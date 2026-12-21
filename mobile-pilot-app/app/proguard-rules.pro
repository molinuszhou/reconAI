# Keep DJI Mobile SDK v5 native/reflection classes
-keep class com.dji.** { *; }
-keep class dji.** { *; }
-dontwarn com.dji.**
-dontwarn dji.**

# Keep OkHttp3 & org.json
-keepattributes Signature
-keepattributes *Annotation*
-dontwarn okhttp3.**
-dontwarn okio.**
-keep class okhttp3.** { *; }
