# JS bridge 메서드가 난독화로 지워지지 않도록 유지
-keepclassmembers class com.bloodline.chronicle.MainActivity$Bridge {
    @android.webkit.JavascriptInterface <methods>;
}
