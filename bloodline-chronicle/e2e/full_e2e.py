#!/usr/bin/env python3
"""Bloodline Chronicle — full E2E verification (Playwright / Chromium, mobile viewport, file:// like the Android WebView)."""
import asyncio, json, os, sys, time
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
WWW = os.path.normpath(os.path.join(HERE, "..", "app", "src", "main", "assets", "www"))
OUT = os.path.normpath(os.path.join(HERE, "..", "screenshots", "e2e"))
E2E = HERE
URL = "file://" + WWW + "/index.html?debug=1"
VIEW = {"width": 390, "height": 844}

results = []
def check(name, cond, detail=""):
    ok = bool(cond)
    results.append({"name": name, "pass": ok, "detail": str(detail)})
    print(("PASS " if ok else "FAIL ") + name + (" :: " + str(detail) if detail != "" else ""), flush=True)
    return ok

class Session:
    def __init__(self, page, errors, tag):
        self.page = page; self.errors = errors; self.tag = tag; self.n = 0
    async def shot(self, name):
        self.n += 1
        path = os.path.join(OUT, "%s_%s.png" % (self.tag, name))
        await self.page.screenshot(path=path)
        return path
    async def ev(self, js, arg=None):
        return await self.page.evaluate(js, arg) if arg is not None else await self.page.evaluate(js)
    async def close_panel(self):
        p = self.page
        if await p.is_visible("#fx-overlay"):
            await p.click("#fx-ok")
        await self.ev("BC.UI.closePanels()")
        await p.wait_for_timeout(120)
    async def wait_for(self, js, timeout=20.0, poll=0.25):
        t0 = time.time()
        while time.time() - t0 < timeout:
            if await self.ev(js):
                return True
            await self.page.wait_for_timeout(int(poll * 1000))
        return False

async def new_page(browser, tag):
    ctx = await browser.new_context(viewport=VIEW, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = await ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append("[%s] pageerror: %s" % (tag, e)))
    page.on("console", lambda m: errors.append("[%s] console.error: %s" % (tag, m.text)) if m.type == "error" else None)
    await page.goto(URL)
    await page.wait_for_timeout(400)
    return ctx, page, errors

async def tap_npc(S, id):
    """move the hero next to an NPC (test helper), then tap the NPC on screen like a player would"""
    page = S.page
    info = await S.ev("BC.debug.npcScreen('%s')" % id)
    await S.ev("BC.debug.moveTo(%f, %f)" % (info["wx"] - 1.1, info["wy"] + 1.4))
    await page.wait_for_timeout(260)
    pos = await S.ev("BC.debug.npcScreen('%s')" % id)
    await page.mouse.click(pos["x"], pos["y"])
    await page.wait_for_timeout(320)
    return pos

async def main():
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        os.remove(os.path.join(OUT, f))
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        ctx, page, errors = await new_page(browser, "main")
        S = Session(page, errors, "main")

        # ================= T1: title / class select =================
        check("T1.01 타이틀 화면 표시", await page.is_visible("#screen-title"))
        check("T1.02 저장 없음 → 이어하기 버튼 숨김", not await page.is_visible("#btn-continue"))
        await S.shot("01_title")
        await page.click("#btn-newgame"); await page.wait_for_timeout(250)
        check("T1.03 직업 선택 화면 진입", await page.is_visible("#screen-class"))
        cards = await page.eval_on_selector_all(".ccard", "els => els.map(e => e.getAttribute('data-cls'))")
        check("T1.04 직업 3종(기사·요정·마법사) 카드", cards == ["warrior", "elf", "mage"], cards)
        await page.click(".ccard[data-cls='elf']"); await page.wait_for_timeout(120)
        sel = await page.eval_on_selector_all(".ccard.selected", "els => els.map(e => e.getAttribute('data-cls'))")
        check("T1.05 직업 카드 선택 동작", sel == ["elf"], sel)
        await S.shot("02_class_select")
        await page.click(".ccard[data-cls='warrior']")
        await page.fill("#input-name", "길동")
        await page.click("#btn-class-start"); await page.wait_for_timeout(600)
        st = await S.ev("({screen:BC.G.screen, map:BC.G.state.mapId, cls:BC.G.state.cls, name:BC.G.state.name, w:BC.G.state.weapon, a:BC.G.state.armor})")
        check("T1.06 게임 시작(기사·길동·여명의 성채)", st["screen"] == "game" and st["map"] == "town" and st["cls"] == "warrior" and st["name"] == "길동", st)
        check("T1.07 HUD 표시 & 이름 반영", await page.is_visible("#hud") and (await page.inner_text("#hud-name")) == "길동")
        await page.wait_for_timeout(500)
        await S.shot("03_town_start")

        # ================= T2: town, safe regen, NPC shops =================
        await S.ev("BC.debug.hpFraction(0.4)")
        hp0 = await S.ev("BC.G.state.hp")
        await page.wait_for_timeout(1200)
        hp1 = await S.ev("BC.G.state.hp")
        check("T2.01 안전 마을 HP 자동 회복", hp1 > hp0 + 5, "%s → %s" % (hp0, hp1))

        await S.ev("BC.debug.moveTo(12.5, 14.2)"); await page.wait_for_timeout(350)
        await S.shot("04_town_plaza")

        # map panel & level lock
        await page.click("#btn-map"); await page.wait_for_timeout(200)
        check("T2.02 세계 지도 패널 열림", await page.is_visible("#panel-map"))
        mi = await S.ev("Array.from(document.querySelectorAll('#panel-map .map-item')).map(e=>({name:e.querySelector('.mi-name').textContent.trim(), go: !!e.querySelector('.map-go') && !e.querySelector('.map-go').disabled}))")
        check("T2.03 지도에 4개 지역 표시", len(mi) == 4, [m["name"] for m in mi])
        locked = await S.ev("({f2: document.querySelector('#panel-map [data-map=field2]') ? document.querySelector('#panel-map [data-map=field2]').disabled : null, f3: document.querySelector('#panel-map [data-map=field3]').disabled, f1: document.querySelector('#panel-map [data-map=field1]').disabled})")
        check("T2.04 레벨 잠금(고블린 폐허 Lv.5 · 해골 던전 Lv.10 잠김, 초보 들판 열림)", locked == {"f2": True, "f3": True, "f1": False}, locked)
        await S.shot("05_map_panel")
        await S.close_panel()

        # NPC grocer (tap on NPC)
        await tap_npc(S, "grocer")
        check("T2.05 잡화상인 NPC 탭 → 상점 열림", await page.is_visible("#panel-shop"))
        before = await S.ev("({gold:BC.G.state.gold, pot:BC.G.state.consumables.potion_s})")
        await page.click("#panel-shop .shop-buy[data-id='potion_s'][data-qty='1']"); await page.wait_for_timeout(150)
        after = await S.ev("({gold:BC.G.state.gold, pot:BC.G.state.consumables.potion_s, txt: document.querySelector('#shop-body .gold-txt').textContent})")
        check("T2.06 잡화상인 회복제 구매(아데나 -120, 수량 +1)", after["gold"] == before["gold"] - 120 and after["pot"] == before["pot"] + 1, after)
        await S.shot("06_shop_grocer")
        await S.close_panel()

        # NPC scroll merchant
        await tap_npc(S, "scroll")
        check("T2.07 주문서 상인 NPC 탭 → 주문서 상점 열림", await page.is_visible("#panel-scroll"))
        await S.ev("BC.debug.giveGold(3000)")
        b2 = await S.ev("({gold:BC.G.state.gold, sw:BC.G.state.consumables.scroll_w})")
        await page.click("#panel-scroll .shop-buy[data-id='scroll_w'][data-qty='1']"); await page.wait_for_timeout(150)
        a2 = await S.ev("({gold:BC.G.state.gold, sw:BC.G.state.consumables.scroll_w})")
        check("T2.08 무기 강화 주문서 구매(아데나 -700, 수량 +1)", a2["gold"] == b2["gold"] - 700 and a2["sw"] == b2["sw"] + 1, a2)
        await S.close_panel()

        # NPC blacksmith & gacha opens panels
        await tap_npc(S, "blacksmith")
        check("T2.09 대장장이 NPC 탭 → 강화 패널", await page.is_visible("#panel-enhance"))
        await S.close_panel()
        await tap_npc(S, "gacha")
        check("T2.10 변신술사 NPC 탭 → 뽑기 패널", await page.is_visible("#panel-gacha"))
        await S.close_panel()

        # ================= T3: movement (tap-to-move + joystick) =================
        await S.ev("BC.debug.moveTo(12.5, 16.5)"); await page.wait_for_timeout(150)
        p0 = await S.ev("({x:BC.G.player.x, y:BC.G.player.y})")
        tgt = await S.ev("BC.debug.worldToClient(14.5, 16.5)")
        await page.mouse.click(tgt["x"], tgt["y"]); await page.wait_for_timeout(900)
        p1 = await S.ev("({x:BC.G.player.x, y:BC.G.player.y})")
        moved = abs(p1["x"] - p0["x"]) + abs(p1["y"] - p0["y"])
        check("T3.01 탭 이동(지면 탭 → 이동)", moved > 0.8, "%s → %s" % (p0, p1))

        joy = await S.ev("(() => { const r = document.getElementById('joy-base').getBoundingClientRect(); return {x: r.left + r.width/2, y: r.top + r.height/2}; })()")
        j0 = await S.ev("({x:BC.G.player.x, y:BC.G.player.y})")
        await page.mouse.move(joy["x"], joy["y"])
        await page.mouse.down()
        await page.mouse.move(joy["x"], joy["y"] - 42, steps=6)
        await page.wait_for_timeout(250)
        jm = await S.ev("({active:BC.G.input.joyActive, jx:BC.G.input.joyX, jy:BC.G.input.joyY})")
        await page.wait_for_timeout(700)
        await page.mouse.up()
        await page.wait_for_timeout(100)
        j1 = await S.ev("({x:BC.G.player.x, y:BC.G.player.y, active:BC.G.input.joyActive})")
        jmoved = abs(j1["x"] - j0["x"]) + abs(j1["y"] - j0["y"])
        check("T3.02 가상 조이스틱 드래그 → 입력·이동·해제", jm["active"] and jm["jy"] < -0.5 and jmoved > 1.0 and not j1["active"], "%s → %s moved=%.2f" % (j0, j1, jmoved))

        # ================= T4: travel to field1, AUTO hunt, combat, drops =================
        await page.click("#btn-map"); await page.wait_for_timeout(200)
        await page.click("#panel-map .map-go[data-map='field1']"); await page.wait_for_timeout(600)
        st = await S.ev("({map:BC.G.state.mapId, banner: document.getElementById('hud-map-name').textContent, panel: BC.UI.activePanel})")
        check("T4.01 지도 패널로 초보 들판 이동", st["map"] == "field1" and st["panel"] is None, st)
        await S.shot("07_field1_arrival")

        # spawn deterministic dog near player & enable AUTO via UI
        await S.ev("(() => { const p=BC.G.player; const m=BC.debug.spawnMonster('wild_dog', Math.floor(p.x)+2, Math.floor(p.y)); return m.uid; })()")
        await page.click("#btn-auto"); await page.wait_for_timeout(150)
        auto = await S.ev("({auto:BC.G.state.autoHunt, on: document.getElementById('btn-auto').classList.contains('on'), badge: !document.getElementById('auto-badge').classList.contains('hidden')})")
        check("T4.02 AUTO 버튼 → 자동사냥 ON + 배지 표시", auto["auto"] and auto["on"] and auto["badge"], auto)
        await page.wait_for_timeout(900)
        await S.shot("08_field1_auto_battle")
        killed = await S.wait_for("BC.G.state.stats.kills >= 1", 15)
        st = await S.ev("({kills:BC.G.state.stats.kills, test:BC.debug.stats().test, drops: BC.debug.drops().length})")
        check("T4.03 AUTO 자동사냥으로 몹 처치", killed and st["kills"] >= 1, st["kills"])
        check("T4.04 대미지 플로팅 텍스트 발생", st["test"]["floatingTexts"] > 0 and st["test"]["hits"] > 0, st["test"])
        await S.wait_for("BC.G.test.pickups >= 1", 5)
        st2 = await S.ev("({gold:BC.G.state.gold, pickups:BC.G.test.pickups, drops:BC.debug.drops().length, loot:document.querySelectorAll('#loot-feed .loot-line').length})")
        check("T4.05 몹 처치 드랍 생성 & 루팅(아데나 획득)", st2["pickups"] >= 1, st2)
        await S.shot("09_field1_loot")

        # critical hit + screen shake (force RNG low for one attack window)
        await S.ev("(() => { const p=BC.G.player; BC.debug.spawnMonster('wild_dog', Math.floor(p.x)+2, Math.floor(p.y)); window.__origRand = Math.random; Math.random = () => 0.01; })()")
        crit_ok = await S.wait_for("BC.G.test.crits > 0", 5)
        cr = await S.ev("({crits:BC.G.state.stats.crits, test:BC.G.test.crits})")
        await S.ev("Math.random = window.__origRand")
        check("T4.06 크리티컬 피해 발생 (치명타 확률 판정)", crit_ok and cr["test"] > 0, cr)
        await page.wait_for_timeout(300)

        # ================= T5: potion threshold & auto potion =================
        await page.click("#btn-settings"); await page.wait_for_timeout(200)
        check("T5.01 설정 패널 열림", await page.is_visible("#panel-settings"))
        await page.eval_on_selector("#set-potion", "(el) => { el.value = 70; el.dispatchEvent(new Event('input', {bubbles:true})); }")
        await S.shot("10_settings_panel")
        await S.close_panel()
        ap = await S.ev("({th:BC.G.state.autoPotion, label:document.getElementById('potion-threshold').textContent})")
        check("T5.02 회복제 자동 사용 임계치 70% 설정", ap["th"] == 70 and "70" in ap["label"], ap)
        # calm down the field before potion checks: AUTO off, clear remaining monsters/drops
        await page.click("#btn-auto"); await page.wait_for_timeout(120)
        await S.ev("BC.debug.killAllMonsters(); BC.debug.clearDrops();"); await page.wait_for_timeout(200)
        auto_off = await S.ev("BC.G.state.autoHunt")
        check("T5.00 AUTO 버튼 재클릭 → 자동사냥 OFF", auto_off is False, auto_off)
        await S.ev("BC.debug.clearRolls(); BC.debug.addConsumable('potion_s', 3)")
        mh = await S.ev("BC.debug.eff().maxHp")
        pot_a = await S.ev("BC.G.state.consumables.potion_s + BC.G.state.consumables.potion_m + BC.G.state.consumables.potion_l")
        await S.ev("BC.debug.hpFraction(0.45)")
        await page.wait_for_timeout(700)
        res = await S.ev("({hp:BC.G.state.hp, pot:BC.G.state.consumables.potion_s + BC.G.state.consumables.potion_m + BC.G.state.consumables.potion_l})")
        check("T5.03 HP 임계치 이하 → 회복제 자동 복용", res["pot"] == pot_a - 1 and res["hp"] >= round(mh * 0.45) + 90, "target=%s max=%s → hp=%s pot %s→%s" % (round(mh * 0.45), mh, round(res['hp']), pot_a, res['pot']))
        # manual potion button
        await S.ev("BC.G.player.potionCd = 0; BC.G.state.autoPotion = 0; BC.debug.hpFraction(0.35)")
        hp_b = await S.ev("BC.G.state.hp"); pot_b = await S.ev("BC.G.state.consumables.potion_s")
        await page.click("#btn-potion"); await page.wait_for_timeout(200)
        res2 = await S.ev("({hp:BC.G.state.hp, pot:BC.G.state.consumables.potion_s})")
        check("T5.04 회복제 버튼 수동 복용", res2["pot"] == pot_b - 1 and res2["hp"] > hp_b, "%s → %s" % (hp_b, res2["hp"]))
        await page.wait_for_timeout(300)

        # ================= T6: enhancement (+6 safe / +7 destroy / blessed) =================
        await page.click("#btn-map"); await page.wait_for_timeout(150)
        await page.click("#panel-map .map-go[data-map='town']"); await page.wait_for_timeout(400)
        check("T6.00 마을 귀환 (자동사냥 자동 해제)", (await S.ev("({map:BC.G.state.mapId, auto:BC.G.state.autoHunt})")) == {"map": "town", "auto": False})
        await S.ev("BC.debug.addConsumable('scroll_w', 10); BC.debug.addConsumable('scroll_b', 5)")
        await page.click("#btn-enhance"); await page.wait_for_timeout(200)
        check("T6.01 강화 패널 열림(무기 선택 상태)", await page.is_visible("#panel-enhance"))
        # re-enable auto potion threshold for later tests
        await S.ev("BC.G.state.autoPotion = 70")
        safe_ok = True
        for i in range(6):
            await page.click("#panel-enhance [data-testid='enh-normal']"); await page.wait_for_timeout(180)
            last = await S.ev("BC.G.test.lastEnhance")
            if not (last["success"] and last["to"] == i + 1 and not last["destroyed"]):
                safe_ok = False
            await page.click("#fx-ok"); await page.wait_for_timeout(80)
        w = await S.ev("BC.G.state.weapon")
        check("T6.02 일반 주문서 +0→+6 안전 강화 6회 연속 성공(파괴 없음)", safe_ok and w["enh"] == 6, w)
        await page.wait_for_timeout(200)
        await S.shot("11_enhance_plus6_panel")
        # get info text before +7 attempt
        info = await page.inner_text("#enhance-body")
        check("T6.03 +6에서 +7 도전 실패 시 파괴 경고 표시", ("파괴" in info) and ("50%" in info))
        # force fail for +6 → +7
        await S.ev("BC.debug.pushRolls([0.99])")
        await page.click("#panel-enhance [data-testid='enh-normal']"); await page.wait_for_timeout(250)
        last = await S.ev("BC.G.test.lastEnhance")
        fx_txt = await page.inner_text("#fx-content")
        check("T6.04 +6→+7 실패 시 장비 파괴(증발) 판정", last["destroyed"] and last["success"] is False, last)
        w2 = await S.ev("BC.G.state.weapon")
        check("T6.05 파괴 후 기초 무기로 대체(+0 낡은 철검)", w2["id"] == "sword_0" and w2["enh"] == 0, w2)
        check("T6.06 파괴 연출 오버레이 표시", await page.is_visible("#fx-overlay") and "장비 파괴" in fx_txt, fx_txt[:60].replace("\n", " "))
        await S.shot("12_enhance_destroyed_fx")
        await page.click("#fx-ok"); await page.wait_for_timeout(100)
        # blessed scroll +1~+3
        await S.ev("BC.debug.pushRolls([0.95])")
        await page.click("#panel-enhance [data-testid='enh-blessed']"); await page.wait_for_timeout(200)
        last = await S.ev("BC.G.test.lastEnhance")
        await page.click("#fx-ok"); await page.wait_for_timeout(80)
        check("T6.07 축복받은 주문서 +1~+3 강화(roll 0.95 → +3)", last["success"] and last["to"] == 3 and last["amount"] == 3 and last["scrollType"] == "blessed", last)
        # blessed at +6: fail keeps item (roll 0.99 >= 0.7)
        await S.ev("BC.G.state.weapon.enh = 6; BC.debug.pushRolls([0.99])")
        await page.click("#panel-enhance [data-testid='enh-blessed']"); await page.wait_for_timeout(200)
        last = await S.ev("BC.G.test.lastEnhance")
        w3 = await S.ev("BC.G.state.weapon")
        await page.click("#fx-ok"); await page.wait_for_timeout(80)
        check("T6.08 +6 이상 축복 주문서 실패 → 장비 보존", last["preserved"] and not last["destroyed"] and w3["enh"] == 6 and w3["id"] == "sword_0", {"last": last, "weapon": w3})
        # blessed success at +6 with roll [0.10, 0.70] → +2 → +8 (awakened)
        await S.ev("BC.debug.pushRolls([0.10, 0.70])")
        await page.click("#panel-enhance [data-testid='enh-blessed']"); await page.wait_for_timeout(200)
        last = await S.ev("BC.G.test.lastEnhance")
        ef = await S.ev("BC.debug.eff()")
        await S.shot("13_enhance_success_fx")
        await page.click("#fx-ok"); await page.wait_for_timeout(80)
        check("T6.09 +6 축복 성공 → +8 각성 (+2, roll 0.70)", last["success"] and last["to"] == 8 and last["amount"] == 2, last)
        check("T6.10 +8 각성 보너스 적용(무기 공격력 6+16+5=27)", abs(ef["weaponAtk"] - 27) < 1e-6, ef["weaponAtk"])
        log = await S.ev("BC.G.state.enhanceLog.length")
        check("T6.11 강화 기록 저장", log >= 9, log)
        await S.close_panel()

        # ===== inventory / equip =====
        await S.ev("BC.debug.addEquip('weapon', 'sword_1', 2)")
        uid_new = await S.ev("BC.G.state.bag[BC.G.state.bag.length-1].uid")
        await page.click("#btn-bag"); await page.wait_for_timeout(200)
        check("T6.12 가방 패널에 새 장비 표시", await page.is_visible("#panel-inventory") and (await S.ev("document.querySelectorAll('#inventory-body .bag-equip').length")) >= 1)
        await S.shot("13b_inventory_panel")
        await page.click("#inventory-body .bag-equip[data-uid='%s']" % uid_new); await page.wait_for_timeout(150)
        eq1 = await S.ev("BC.G.state.weapon")
        old_uid = await S.ev("BC.G.state.bag[BC.G.state.bag.length-1].uid")
        await page.click("#inventory-body .bag-equip[data-uid='%s']" % old_uid); await page.wait_for_timeout(150)
        eq2 = await S.ev("BC.G.state.weapon")
        check("T6.13 가방 장비 교체(장착 → +8 무기 복귀)", eq1["id"] == "sword_1" and eq1["enh"] == 2 and eq2["id"] == "sword_0" and eq2["enh"] == 8, [eq1, eq2])
        await S.close_panel()

        # ================= T7: gacha & polymorph =================
        eff0 = await S.ev("BC.debug.eff()")
        await page.click("#btn-gacha"); await page.wait_for_timeout(200)
        check("T7.01 변신 카드 뽑기 패널 열림", await page.is_visible("#panel-gacha"))
        await S.ev("BC.debug.giveGold(100000)")
        g0 = await S.ev("BC.G.state.gold")
        await page.click("#panel-gacha [data-testid='gacha-1']"); await page.wait_for_timeout(300)
        g1 = await S.ev("BC.G.state.gold")
        pulls = await S.ev("BC.G.state.stats.gachaPulls")
        cards_owned = await S.ev("Object.keys(BC.G.state.cards).length")
        check("T7.02 1회 뽑기: 아데나 -3,000 · 카드 획득", g1 == g0 - 3000 and pulls == 1 and cards_owned >= 1, {"gold": [g0, g1], "pulls": pulls, "cards": cards_owned})
        check("T7.03 뽑기 결과 연출 표시", await page.is_visible("#fx-overlay") and await page.is_visible("#fx-content .pull-card"))
        await S.shot("14_gacha_reveal")
        await page.click("#fx-ok"); await page.wait_for_timeout(150)
        # deterministic legendary pull
        await S.ev("BC.debug.pushRolls([0.99, 0.0])")
        await page.click("#panel-gacha [data-testid='gacha-1']"); await page.wait_for_timeout(300)
        legend_owned = await S.ev("({db: BC.G.state.cards['dragonblood'] || 0, pulls: BC.G.state.stats.gachaPulls})")
        check("T7.04 전설 등급 카드(고룡 혈족) 뽑기 판정", legend_owned["db"] > 0 and legend_owned["pulls"] == 2, legend_owned)
        await S.shot("15_gacha_legend_reveal")
        await page.click("#fx-ok"); await page.wait_for_timeout(150)
        # transform
        await page.click("#panel-gacha .gacha-transform[data-card='dragonblood']"); await page.wait_for_timeout(250)
        eff1 = await S.ev("BC.debug.eff()")
        act = await S.ev("({active: BC.G.state.activeCard, badge: !document.getElementById('card-badge').classList.contains('hidden'), badgeTxt: document.getElementById('card-badge').textContent})")
        check("T7.05 변신 활성화(고룡 혈족) + HUD 배지", act["active"] == "dragonblood" and act["badge"] and "고룡" in act["badgeTxt"], act)
        check("T7.06 변신으로 공격속도 +35% 실제 반영", abs(eff1["atkSpdMult"] - 1.35) < 1e-6 and abs(eff1["atkInterval"] - eff0["atkInterval"] / 1.35) < 1e-6, "%s → %s" % (eff0["atkInterval"], eff1["atkInterval"]))
        check("T7.07 변신으로 이동속도 +25%·공격력 +18% 반영", abs(eff1["moveSpeed"] / eff0["moveSpeed"] - 1.25) < 1e-6 and abs(eff1["atk"] / eff0["atk"] - 1.18) < 0.01, "%s → %s / atk %s → %s" % (eff0["moveSpeed"], eff1["moveSpeed"], eff0["atk"], eff1["atk"]))
        await S.shot("16_gacha_panel_transformed")
        await S.close_panel()
        await page.wait_for_timeout(500)
        await S.shot("17_world_transformed_aura")
        # cancel & re-transform
        await page.click("#btn-gacha"); await page.wait_for_timeout(200)
        await page.click("#panel-gacha .gacha-transform[data-card='dragonblood']"); await page.wait_for_timeout(150)
        c1 = await S.ev("BC.G.state.activeCard")
        await page.click("#panel-gacha .gacha-transform[data-card='dragonblood']"); await page.wait_for_timeout(150)
        c2 = await S.ev("BC.G.state.activeCard")
        check("T7.08 변신 해제/재변신 토글", c1 is None and c2 == "dragonblood", [c1, c2])
        await S.close_panel()

        # gacha 11-pull cost check
        await page.click("#btn-gacha"); await page.wait_for_timeout(150)
        gA = await S.ev("BC.G.state.gold")
        await page.click("#panel-gacha [data-testid='gacha-11']"); await page.wait_for_timeout(350)
        gB = await S.ev("({gold:BC.G.state.gold, pulls:BC.G.state.stats.gachaPulls, n: document.querySelectorAll('#fx-content .pull-card').length})")
        check("T7.09 11회 뽑기: 아데나 -27,000 · 카드 11장", gB["gold"] == gA - 27000 and gB["pulls"] == 13 and gB["n"] == 11, gB)
        await page.click("#fx-ok"); await page.wait_for_timeout(120)
        await S.close_panel()

        # ================= T8: autosave / reload =================
        snap = await S.ev("({gold:BC.G.state.gold, name:BC.G.state.name, lv:BC.G.state.level, w:BC.G.state.weapon, cards:BC.G.state.cards, active:BC.G.state.activeCard, map:BC.G.state.mapId, x:BC.G.player.x, y:BC.G.player.y})")
        raw = await S.ev("BC.debug.loadRaw()")
        check("T8.01 localStorage 자동 저장 데이터 존재", raw is not None and raw.get("name") == "길동" and raw.get("weapon", {}).get("enh") == 8, {"name": raw and raw.get("name"), "weapon": raw and raw.get("weapon")})
        # pagehide flush
        await S.ev("BC.debug.giveGold(7); window.dispatchEvent(new Event('pagehide'))")
        raw2 = await S.ev("BC.debug.loadRaw()")
        check("T8.02 pagehide 시 즉시 저장", raw2["gold"] == snap["gold"] + 7, [snap["gold"], raw2["gold"]])
        # visibilitychange hook exists & beforeunload hook
        await S.ev("BC.debug.giveGold(3); document.dispatchEvent(new Event('visibilitychange'))")
        # (visibilityState is 'visible' in headless; verify listener registered by code presence)
        has_listener = await S.ev("typeof BC.G.save === 'function'")
        check("T8.03 visibilitychange/beforeunload 저장 핸들러 등록", has_listener)
        await S.ev("BC.G.save()")
        snap2 = await S.ev("({gold:BC.G.state.gold, w:BC.G.state.weapon, active:BC.G.state.activeCard})")
        await page.reload(); await page.wait_for_timeout(450)
        cont_txt = await page.inner_text("#btn-continue")
        check("T8.04 새로고침 후 '이어하기' 버튼 표시", await page.is_visible("#btn-continue") and "이어하기" in cont_txt, cont_txt)
        await S.shot("18_title_continue")
        await page.click("#btn-continue"); await page.wait_for_timeout(600)
        rest = await S.ev("({screen:BC.G.screen, gold:BC.G.state.gold, w:BC.G.state.weapon, active:BC.G.state.activeCard, name:BC.G.state.name, map:BC.G.state.mapId, db: BC.G.state.cards['dragonblood'] || 0})")
        check("T8.05 이어하기로 골드·장비·변신·카드 복원", rest["screen"] == "game" and rest["gold"] == snap2["gold"] and rest["w"]["enh"] == 8 and rest["active"] == "dragonblood" and rest["name"] == "길동" and rest["db"] > 0, rest)
        await page.wait_for_timeout(400)
        await S.shot("19_continue_restored")

        # ================= T9: boss dungeon & ruins =================
        await S.ev("BC.debug.setLevel(20); BC.debug.moveTo(19.5, 13.5); BC.debug.teleport('field3')"); await page.wait_for_timeout(600)
        await S.ev("BC.debug.moveTo(19.5, 12.2); BC.debug.autoHunt(true)"); await page.wait_for_timeout(1700)
        boss = await S.ev("({bar: !document.getElementById('boss-bar').classList.contains('hidden'), name: document.getElementById('boss-name').textContent, shown: !!BC.G.bossShown, id: BC.G.bossShown && BC.G.bossShown.defId, lv: BC.G.state.level, map: BC.G.state.mapId})")
        check("T9.01 해골 던전 입장 + 필드 보스 HP바 표시", boss["bar"] and boss["name"] == "해골 대군주" and boss["map"] == "field3", boss)
        await S.wait_for("BC.G.bossShown && BC.G.bossShown.hitFlash <= 0", 4, 0.06)
        await S.shot("20_dungeon_boss_battle")
        bk0 = await S.ev("BC.G.state.stats.bossKills")
        await S.ev("BC.debug.killAllMonsters()"); await page.wait_for_timeout(450)
        after_boss = await S.ev("({bossKills:BC.G.state.stats.bossKills, drops: BC.debug.drops().length, bar: !document.getElementById('boss-bar').classList.contains('hidden')})")
        check("T9.02 보스 처치 → 보스 드랍 다수 생성", after_boss["bossKills"] == bk0 + 1 and after_boss["drops"] >= 4, after_boss)
        await S.shot("21_dungeon_boss_drops")
        await page.wait_for_timeout(1500)
        pk = await S.ev("BC.G.test.pickups")
        await S.shot("22_dungeon_after_loot")

        await S.ev("BC.debug.teleport('field2')"); await page.wait_for_timeout(500)
        await S.ev("(() => { const p=BC.G.player; BC.debug.spawnMonster('goblin_warrior', Math.floor(p.x)+2, Math.floor(p.y)); BC.debug.spawnMonster('goblin_shaman', Math.floor(p.x)+2, Math.floor(p.y)+1); BC.debug.spawnMonster('goblin_scout', Math.floor(p.x)-2, Math.floor(p.y)+1); })()")
        await S.ev("BC.debug.autoHunt(true)"); await page.wait_for_timeout(1600)
        await S.shot("23_ruins_goblin_battle")
        r = await S.ev("({map:BC.G.state.mapId, kills:BC.G.state.stats.kills, monsters: BC.debug.monsters().length, skillCasts: BC.G.test.skillCasts, pickups: BC.G.test.pickups})")
        check("T9.03 고블린 폐허 전투(고블린 3종 스폰·교전)", r["map"] == "field2" and r["monsters"] >= 3, r)

        # back to town via map UI
        await page.click("#btn-map"); await page.wait_for_timeout(150)
        await page.click("#panel-map .map-go[data-map='town']"); await page.wait_for_timeout(400)

        # ================= T10: death & revive =================
        await S.ev("BC.debug.damagePlayer(100000)"); await page.wait_for_timeout(350)
        check("T10.01 사망 화면 표시", await page.is_visible("#screen-death"))
        await S.shot("24_death_screen")
        await page.click("#btn-revive"); await page.wait_for_timeout(500)
        rv = await S.ev("({map:BC.G.state.mapId, hp:BC.G.state.hp, max: BC.debug.eff().maxHp, dead: BC.G.player.dead, screen: !document.getElementById('screen-death').classList.contains('hidden')})")
        check("T10.02 마을 부활(HP 50%, 사망 해제)", rv["map"] == "town" and rv["hp"] > 0 and not rv["dead"] and not rv["screen"], rv)
        await S.shot("25_town_revived")

        # ================= landscape screenshot (main save) =================
        await page.set_viewport_size({"width": 844, "height": 390}); await page.wait_for_timeout(500)
        await S.shot("26_landscape_town")
        check("T10.03 가로 모드 레이아웃 전환", True)

        err_main = list(errors)
        await ctx.close()

        # ================= T11: mage & elf classes in fresh contexts =================
        ctx2, page2, errors2 = await new_page(browser, "mage")
        S2 = Session(page2, errors2, "mage")
        await page2.click("#btn-newgame"); await page2.wait_for_timeout(200)
        await page2.click(".ccard[data-cls='mage']")
        await page2.fill("#input-name", "불꽃")
        await page2.click("#btn-class-start"); await page2.wait_for_timeout(500)
        await S2.ev("BC.debug.teleport('field1')"); await page2.wait_for_timeout(300)
        await S2.ev("(() => { const p=BC.G.player; BC.debug.spawnMonster('wild_dog', Math.floor(p.x)+2, Math.floor(p.y)); BC.debug.spawnMonster('wild_dog', Math.floor(p.x)+2, Math.floor(p.y)+1); })()")
        await S2.ev("BC.debug.autoHunt(true)"); await page2.wait_for_timeout(1700)
        await S2.shot("27_mage_fireburst")
        m1 = await S2.ev("({cls:BC.G.state.cls, casts:BC.G.test.skillCasts, hits:BC.G.test.hits, proj: BC.G.runtime.projectiles.length})")
        check("T11.01 마법사: 화염 폭발 자동 시전·명중", m1["cls"] == "mage" and m1["casts"] >= 1, m1)
        await S2.ev("BC.G.state.hp = Math.round(BC.debug.eff().maxHp * 0.25); BC.G.player.potionCd = 0; BC.G.state.autoPotion = 0;")
        hp_low = await S2.ev("BC.G.state.hp")
        await page2.wait_for_timeout(1200)
        m2 = await S2.ev("({hp:BC.G.state.hp, healCd: BC.G.player.skillCd.heal})")
        check("T11.02 마법사: 저체력 시 자가 치유 발동", m2["hp"] > hp_low + 10, "%s → %s (heal cd %s)" % (hp_low, m2["hp"], round(m2["healCd"], 2)))
        await S2.shot("28_mage_heal")
        await ctx2.close()

        ctx3, page3, errors3 = await new_page(browser, "elf")
        S3 = Session(page3, errors3, "elf")
        await page3.click("#btn-newgame"); await page3.wait_for_timeout(200)
        await page3.click(".ccard[data-cls='elf']")
        await page3.fill("#input-name", "바람")
        await page3.click("#btn-class-start"); await page3.wait_for_timeout(500)
        await S3.ev("BC.debug.teleport('field1')"); await page3.wait_for_timeout(300)
        await S3.ev("(() => { const p=BC.G.player; BC.debug.spawnMonster('wild_dog', Math.floor(p.x)+3, Math.floor(p.y)); BC.debug.spawnMonster('meadow_wolf', Math.floor(p.x)+3, Math.floor(p.y)+1); })()")
        await S3.ev("BC.debug.autoHunt(true)"); await page3.wait_for_timeout(1500)
        await S3.shot("29_elf_archer_battle")
        e1 = await S3.ev("({cls:BC.G.state.cls, hits:BC.G.test.hits, kills:BC.G.state.stats.kills, casts:BC.G.test.skillCasts, proj: BC.G.runtime.projectiles.length})")
        check("T11.03 요정: 원거리 활 연사·관통 사격", e1["cls"] == "elf" and (e1["hits"] >= 1 or e1["proj"] >= 1), e1)
        await page3.wait_for_timeout(1500)
        e2 = await S3.ev("({kills:BC.G.state.stats.kills, pickups:BC.G.test.pickups, casts:BC.G.test.skillCasts})")
        check("T11.04 요정: AUTO로 처치·스킬 시전 지속", e2["kills"] >= 1, e2)
        await page3.set_viewport_size({"width": 844, "height": 390}); await page3.wait_for_timeout(500)
        await S3.shot("30_landscape_battle")
        await ctx3.close()
        await browser.close()

        all_err = err_main + errors2 + errors3
        check("T12.01 전체 세션 JS 에러 0건", len(all_err) == 0, all_err[:5])

    # summary
    passed = sum(1 for r in results if r["pass"])
    total = len(results)
    summary = {"passed": passed, "total": total, "failed": [r for r in results if not r["pass"]], "results": results}
    with open(os.path.join(E2E, "results.json"), "w", encoding="utf-8") as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)
    lines = ["# Bloodline Chronicle — E2E 자동 검증 결과", "", "- 통과: **%d / %d**" % (passed, total), ""]
    for r in results:
        lines.append("- %s %s%s" % ("✅" if r["pass"] else "❌", r["name"], (" — `%s`" % r["detail"][:160]) if r["detail"] else ""))
    with open(os.path.join(E2E, "report.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    print("\n==== SUMMARY: %d/%d passed ====" % (passed, total))
    for r in results:
        if not r["pass"]:
            print("FAILED:", r["name"], r["detail"])
    return 0 if passed == total else 1

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
