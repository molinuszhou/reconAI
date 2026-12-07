plugins {
    id("com.android.application") version "8.6.1"
    id("org.jetbrains.kotlin.android") version "2.0.20"
    id("org.jetbrains.kotlin.plugin.compose") version "2.0.20"
}

android {
    namespace = "hk.reconai.fieldpilot"
    compileSdk = 35

    defaultConfig {
        applicationId = "hk.reconai.fieldpilot"
        minSdk = 26 // Android 8.0+ (Compatible with DJI RC Plus & DJI RC Pro Enterprise)
        targetSdk = 34
        versionCode = 15
        versionName = "1.5.0-cesium-msdk5"

        // Configure your Recon AI Server URL (Cloud / Local Field Laptop)
        buildConfigField("String", "RECON_AI_BASE_URL", "\"https://your-reconai-server.example.com\"")
        // Replace with your DJI Developer Portal App Key for MSDK v5
        manifestPlaceholders["DJI_API_KEY"] = "REPLACE_WITH_YOUR_DJI_MSDK_V5_APP_KEY"

        ndk {
            abiFilters += listOf("arm64-v8a", "armeabi-v7a")
        }
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    packaging {
        jniLibs {
            keepDebugSymbols += listOf("*/*/libdjivideo.so", "*/*/libSDKRelativeJNI.so")
            useLegacyPackaging = true
        }
    }
}

dependencies {
    // DJI Mobile SDK v5 (Aircraft / RC Plus / Matrice 4E / M350 RTK / M3E)
    implementation("com.dji:dji-sdk-v5-aircraft:5.10.0")
    compileOnly("com.dji:dji-sdk-v5-aircraft-provided:5.10.0")
    runtimeOnly("com.dji:dji-sdk-v5-networkImp:5.10.0")

    // Jetpack Compose (RC Plus Landscape Touch HUD)
    implementation(platform("androidx.compose:compose-bom:2024.10.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.6")

    // Networking & Async Coroutines
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    implementation("org.json:json:20240303")
}
