plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "app.flipscore.reader"
    compileSdk = 35

    /* 开源仓库里不放签名密钥：
       有 app/scorestand.jks 就用它（本地构建），没有就用 debug 签名，
       别人 clone 下来也能直接 assembleDebug/assembleRelease 打包。 */
    signingConfigs {
        create("release") {
            val ks = file("scorestand.jks")
            if (ks.exists()) {
                storeFile = ks
                storePassword = System.getenv("FLIPSCORE_KS_PASS") ?: ""
                keyAlias = System.getenv("FLIPSCORE_KS_ALIAS") ?: ""
                keyPassword = System.getenv("FLIPSCORE_KS_PASS") ?: ""
            }
        }
    }

    defaultConfig {
        applicationId = "app.flipscore.reader"
        minSdk = 24
        targetSdk = 35
        versionCode = 145
        versionName = "5.1.3"

        // ML Kit 的模型带了四个 ABI 的原生库（约 1MB）。真机只有 ARM；
        // 去掉 x86 两个能省 18MB —— 这是个人自用包，不值得为模拟器背这个体积。
        // 只发 arm64：现在的安卓设备基本都是 arm64，
        // 留着 32 位（armeabi-v7a）只会让 MediaPipe / ML Kit 各多带一套原生库。
        ndk {
            abiFilters += listOf("arm64-v8a")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            isShrinkResources = false
            if (file("scorestand.jks").exists()) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    // 相机：CameraX 取帧给眨眼分析用；扭头模式走 ML Kit 人脸
    implementation("androidx.camera:camera-core:1.3.4")
    implementation("androidx.camera:camera-camera2:1.3.4")
    implementation("androidx.camera:camera-lifecycle:1.3.4")
    implementation("androidx.camera:camera-view:1.3.4")
    // 扭头翻页仍用 ML Kit 人脸检测（4.68 原方案，未改）
    implementation("com.google.mlkit:face-detection:16.1.7")
    // 眨眼翻页：MediaPipe Face Landmarker（EAR 关键点）
    implementation("com.google.mediapipe:tasks-vision:0.10.14")
    // 端上文字识别：给扫描版曲谱判语言用，可再省约 13MB
    implementation("com.google.mlkit:text-recognition-chinese:16.0.1")
}
