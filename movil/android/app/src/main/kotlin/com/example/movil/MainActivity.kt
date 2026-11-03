package com.example.movil

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        // HU-07: Android 13+ exige permiso para mostrar la notificación fija
        // "Viaje en curso" del servicio de GPS en primer plano.
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "controltsr/permisos")
            .setMethodCallHandler { call, result ->
                if (call.method != "notificaciones") {
                    result.notImplemented()
                    return@setMethodCallHandler
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                    checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                ) {
                    requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 7101)
                }
                result.success(null)
            }
    }
}
