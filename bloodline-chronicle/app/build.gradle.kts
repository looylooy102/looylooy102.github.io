plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.bloodline.chronicle"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.bloodline.chronicle"
        minSdk = 26
        targetSdk = 34
        versionCode = 1
        versionName = "0.1.0"
    }

    buildTypes {
        debug {
            isMinifyEnabled = false
        }
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            // 프로토타입 배포용: 로컬 debug 키로 서명 (스토어 출시 시 별도 릴리스 키로 교체)
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    // app/src/main/assets/www/ 의 게임 에셋을 APK에 그대로 번들 (오프라인 실행)
    sourceSets["main"].assets.srcDirs("src/main/assets")
}

dependencies {
    // 외부 라이브러리 없음 — 순수 Android SDK WebView + Kotlin stdlib.
    // (APK 크기 최소화, 오프라인 실행, 서버/광고/추적 SDK 없음)
}
