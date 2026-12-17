package com.kcmys.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.util.Base64
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.ActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.app.NotificationCompat
import androidx.core.content.FileProvider
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream

class MainActivity : ComponentActivity() {

    private lateinit var webView: WebView
    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null
    private var lastBackPressTime: Long = 0L
    private var cardPhotoUri: Uri? = null

    private val notificationPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { _ -> }

    private val cameraPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { isGranted ->
            if (isGranted) {
                launchCameraForCard()
            } else {
                Toast.makeText(
                    this,
                    "Kartvizit taramak için kamera izni gerekiyor",
                    Toast.LENGTH_SHORT
                ).show()
            }
        }

    private val takeCardPictureLauncher =
        registerForActivityResult(ActivityResultContracts.TakePicture()) { success ->
            if (success) {
                cardPhotoUri?.let { processCardImage(it) }
            }
        }

    private val pickCardImageLauncher =
        registerForActivityResult(ActivityResultContracts.GetContent()) { uri ->
            uri?.let { processCardImage(it) }
        }

    private val filePickerLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result: ActivityResult ->
            if (result.resultCode == RESULT_OK) {
                val data = result.data
                val results: Array<Uri>? = when {
                    data?.dataString != null -> arrayOf(Uri.parse(data.dataString))
                    data?.clipData != null -> {
                        val clip = data.clipData!!
                        Array(clip.itemCount) { index -> clip.getItemAt(index).uri }
                    }
                    else -> null
                }
                fileUploadCallback?.onReceiveValue(results)
            } else {
                fileUploadCallback?.onReceiveValue(null)
            }
            fileUploadCallback = null
        }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WindowCompat.setDecorFitsSystemWindows(window, true)
        window.statusBarColor = Color.parseColor("#0f141c")
        window.navigationBarColor = Color.parseColor("#090d16")
        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        }

        createNotificationChannel()

        webView = WebView(this).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.parseColor("#0f141c"))
            setLayerType(View.LAYER_TYPE_HARDWARE, null)
        }

        setupWebSettings()
        setupClients()
        setupBackPressHandler()

        webView.addJavascriptInterface(AndroidBridge(this), "AndroidBridge")
        setContentView(webView)
        webView.loadUrl("file:///android_asset/index.html")
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                "crm_reminders",
                "Müşteri Hatırlatıcıları",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Günü gelen müşteri görüşme ve takip hatırlatıcıları"
                enableLights(true)
                lightColor = Color.parseColor("#F97316")
                enableVibration(true)
                setShowBadge(true)
            }
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.createNotificationChannel(channel)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebSettings() {
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = true
            allowContentAccess = true
            useWideViewPort = true
            loadWithOverviewMode = true
            cacheMode = WebSettings.LOAD_DEFAULT
            mediaPlaybackRequiresUserGesture = false
            builtInZoomControls = false
            displayZoomControls = false
            setSupportZoom(false)
        }
    }

    private fun setupClients() {
        webView.webViewClient = object : WebViewClient() {
            @Deprecated("Deprecated in Java")
            override fun shouldOverrideUrlLoading(view: WebView?, url: String?): Boolean {
                if (url == null) return false
                return when {
                    url.startsWith("tel:") -> {
                        try {
                            startActivity(Intent(Intent.ACTION_DIAL, Uri.parse(url)))
                        } catch (_: Exception) {
                            Toast.makeText(this@MainActivity, "Arama başlatılamadı", Toast.LENGTH_SHORT).show()
                        }
                        true
                    }
                    url.startsWith("mailto:") -> {
                        try {
                            startActivity(Intent(Intent.ACTION_SENDTO, Uri.parse(url)))
                        } catch (_: Exception) {
                            Toast.makeText(this@MainActivity, "E-posta uygulaması bulunamadı", Toast.LENGTH_SHORT).show()
                        }
                        true
                    }
                    url.startsWith("geo:") -> {
                        try {
                            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                        } catch (_: Exception) {
                            Toast.makeText(this@MainActivity, "Harita uygulaması bulunamadı", Toast.LENGTH_SHORT).show()
                        }
                        true
                    }
                    url.startsWith("file:///android_asset/") -> false
                    else -> {
                        try {
                            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                            true
                        } catch (_: Exception) {
                            false
                        }
                    }
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileUploadCallback?.onReceiveValue(null)
                fileUploadCallback = filePathCallback

                val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "*/*"
                    putExtra(
                        Intent.EXTRA_MIME_TYPES,
                        arrayOf(
                            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                            "application/vnd.ms-excel",
                            "application/octet-stream",
                            "*/*"
                        )
                    )
                }

                return try {
                    filePickerLauncher.launch(Intent.createChooser(intent, "Excel (.xlsx) Dosyası Seçin"))
                    true
                } catch (_: Exception) {
                    fileUploadCallback?.onReceiveValue(null)
                    fileUploadCallback = null
                    false
                }
            }
        }
    }

    private fun setupBackPressHandler() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "window.handleAndroidBackPressed ? window.handleAndroidBackPressed() : false"
                ) { result ->
                    val handledInWeb = result != null && (result == "true" || result.toBoolean())
                    if (!handledInWeb) {
                        val now = System.currentTimeMillis()
                        if (now - lastBackPressTime >= 2000L) {
                            lastBackPressTime = now
                            Toast.makeText(this@MainActivity, "Çıkmak için tekrar basın", Toast.LENGTH_SHORT).show()
                        } else {
                            finish()
                        }
                    }
                }
            }
        })
    }

    private fun launchCameraForCard() {
        try {
            val cardFile = File(cacheDir, "temp_card_scan.jpg")
            val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", cardFile)
            cardPhotoUri = uri
            takeCardPictureLauncher.launch(uri)
        } catch (e: Exception) {
            Toast.makeText(this, "Kamera başlatılamadı: ${e.message}", Toast.LENGTH_LONG).show()
        }
    }

    private fun processCardImage(uri: Uri) {
        try {
            Toast.makeText(this, "Kartvizit taranıyor, bilgiler çıkarılıyor...", Toast.LENGTH_SHORT).show()
            val image = InputImage.fromFilePath(this, uri)
            val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
            recognizer.process(image)
                .addOnSuccessListener { visionText: Text ->
                    val linesArray = JSONArray()
                    for (block in visionText.textBlocks) {
                        for (line in block.lines) {
                            val trimmed = line.text.trim()
                            if (trimmed.isNotEmpty()) {
                                linesArray.put(trimmed)
                            }
                        }
                    }
                    val resultJson = JSONObject().apply {
                        put("fullText", visionText.text)
                        put("lines", linesArray)
                    }
                    val base64Json = Base64.encodeToString(
                        resultJson.toString().toByteArray(Charsets.UTF_8),
                        Base64.NO_WRAP
                    )
                    runOnUiThread {
                        webView.evaluateJavascript(
                            "window.onBusinessCardScanned && window.onBusinessCardScanned(decodeURIComponent(escape(atob('$base64Json'))));",
                            null
                        )
                    }
                }
                .addOnFailureListener { e: Exception ->
                    runOnUiThread {
                        Toast.makeText(this, "Kartvizit metni okunamadı: ${e.message}", Toast.LENGTH_LONG).show()
                    }
                }
        } catch (e: Exception) {
            Toast.makeText(this, "Fotoğraf işlenirken hata oluştu: ${e.message}", Toast.LENGTH_LONG).show()
        }
    }

    inner class AndroidBridge(private val context: Context) {

        @JavascriptInterface
        fun showToast(message: String, isLong: Boolean) {
            runOnUiThread {
                Toast.makeText(context, message, if (isLong) Toast.LENGTH_LONG else Toast.LENGTH_SHORT).show()
            }
        }

        @JavascriptInterface
        fun vibrate(milliseconds: Long) {
            try {
                val duration = milliseconds.coerceAtMost(500L)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    val vm = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
                    vm?.defaultVibrator?.vibrate(
                        VibrationEffect.createOneShot(duration, VibrationEffect.DEFAULT_AMPLITUDE)
                    )
                } else {
                    @Suppress("DEPRECATION")
                    val vibrator = context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        vibrator?.vibrate(
                            VibrationEffect.createOneShot(duration, VibrationEffect.DEFAULT_AMPLITUDE)
                        )
                    } else {
                        @Suppress("DEPRECATION")
                        vibrator?.vibrate(duration)
                    }
                }
            } catch (_: Exception) {
            }
        }

        @JavascriptInterface
        fun dialPhone(phoneNumber: String) {
            runOnUiThread {
                try {
                    val cleanPhone = Regex("[^0-9+]").replace(phoneNumber, "")
                    context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$cleanPhone")))
                } catch (_: Exception) {
                    Toast.makeText(context, "Arama ekranı açılamadı: $phoneNumber", Toast.LENGTH_SHORT).show()
                }
            }
        }

        @JavascriptInterface
        fun shareExcelFile(base64Data: String, fileName: String) {
            runOnUiThread {
                try {
                    val bytes = Base64.decode(base64Data, Base64.DEFAULT)
                    val exportDir = File(context.cacheDir, "exports").apply { mkdirs() }
                    val safeName = Regex("[^a-zA-Z0-9._-]").replace(File(fileName).name, "_")
                    val targetFile = File(exportDir, safeName)
                    FileOutputStream(targetFile).use { it.write(bytes) }

                    val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", targetFile)
                    val shareIntent = Intent(Intent.ACTION_SEND).apply {
                        type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                        putExtra(Intent.EXTRA_STREAM, uri)
                        putExtra(Intent.EXTRA_SUBJECT, fileName)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    val chooser = Intent.createChooser(shareIntent, "Excel Dosyasını Paylaş / Gönder").apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    context.startActivity(chooser)
                    Toast.makeText(context, "$fileName dışa aktarıldı!", Toast.LENGTH_SHORT).show()
                } catch (e: Exception) {
                    Toast.makeText(context, "Dosya paylaşılamadı: ${e.message}", Toast.LENGTH_LONG).show()
                }
            }
        }

        @JavascriptInterface
        fun getAppVersion(): String = "2.0.0"

        @JavascriptInterface
        fun isNativeApp(): Boolean = true

        @JavascriptInterface
        fun setStatusBarTheme(isDark: Boolean) {
            runOnUiThread {
                val statusBarColor = if (isDark) "#0f141c" else "#f8fafc"
                val navBarColor = if (isDark) "#090d16" else "#f1f5f9"
                val webBgColor = if (isDark) "#0f141c" else "#f8fafc"
                try {
                    window.statusBarColor = Color.parseColor(statusBarColor)
                    window.navigationBarColor = Color.parseColor(navBarColor)
                    webView.setBackgroundColor(Color.parseColor(webBgColor))
                    WindowInsetsControllerCompat(window, window.decorView).apply {
                        isAppearanceLightStatusBars = !isDark
                        isAppearanceLightNavigationBars = !isDark
                    }
                } catch (_: Exception) {
                }
            }
        }

        @JavascriptInterface
        fun sendReminderNotification(id: Int, title: String, message: String) {
            runOnUiThread {
                try {
                    val intent = Intent(context, MainActivity::class.java).apply {
                        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                    }
                    val pendingIntent = PendingIntent.getActivity(
                        context,
                        id,
                        intent,
                        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                    )
                    val builder = NotificationCompat.Builder(context, "crm_reminders")
                        .setSmallIcon(R.mipmap.ic_launcher)
                        .setContentTitle(title)
                        .setContentText(message)
                        .setStyle(NotificationCompat.BigTextStyle().bigText(message))
                        .setPriority(NotificationCompat.PRIORITY_HIGH)
                        .setContentIntent(pendingIntent)
                        .setAutoCancel(true)
                        .setDefaults(NotificationCompat.DEFAULT_ALL)

                    val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                    nm.notify(id, builder.build())
                } catch (_: Exception) {
                }
            }
        }

        @JavascriptInterface
        fun requestNotificationPermission() {
            runOnUiThread {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                    checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                ) {
                    notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                }
            }
        }

        @JavascriptInterface
        fun scanBusinessCard() {
            runOnUiThread {
                if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                    launchCameraForCard()
                } else {
                    cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
                }
            }
        }

        @JavascriptInterface
        fun pickCardImage() {
            runOnUiThread {
                try {
                    pickCardImageLauncher.launch("image/*")
                } catch (e: Exception) {
                    Toast.makeText(this@MainActivity, "Galeri açılamadı: ${e.message}", Toast.LENGTH_SHORT).show()
                }
            }
        }

        @JavascriptInterface
        fun openNavigation(addressOrQuery: String) {
            runOnUiThread {
                try {
                    val geoUri = Uri.parse("geo:0,0?q=${Uri.encode(addressOrQuery)}")
                    val mapIntent = Intent(Intent.ACTION_VIEW, geoUri).apply {
                        flags = Intent.FLAG_ACTIVITY_NEW_TASK
                    }
                    context.startActivity(mapIntent)
                } catch (_: Exception) {
                    try {
                        val webMapUri = Uri.parse(
                            "https://www.google.com/maps/search/?api=1&query=${Uri.encode(addressOrQuery)}"
                        )
                        context.startActivity(
                            Intent(Intent.ACTION_VIEW, webMapUri).apply {
                                flags = Intent.FLAG_ACTIVITY_NEW_TASK
                            }
                        )
                    } catch (_: Exception) {
                        Toast.makeText(context, "Harita uygulaması açılamadı", Toast.LENGTH_SHORT).show()
                    }
                }
            }
        }
    }
}
