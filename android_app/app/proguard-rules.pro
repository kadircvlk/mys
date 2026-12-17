# Keep JavascriptInterface bridge methods intact for WebView
-keepclassmembers class com.kcmys.app.MainActivity$AndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
