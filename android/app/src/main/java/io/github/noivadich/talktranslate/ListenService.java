package io.github.noivadich.talktranslate;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

/** Giữ micro, mạng và âm thanh chạy tiếp khi khóa máy hoặc chuyển ứng dụng. Việc dịch vẫn do trang trong MainActivity làm. */
public class ListenService extends Service {
    static final String STOP = "io.github.noivadich.talktranslate.STOP";
    private static final String CHANNEL = "listen";
    private PowerManager.WakeLock wake;

    static void start(Context c) { c.startForegroundService(new Intent(c, ListenService.class)); }

    static void stop(Context c) { c.stopService(new Intent(c, ListenService.class)); }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Live listen", NotificationManager.IMPORTANCE_LOW));
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        PendingIntent stop = PendingIntent.getActivity(this, 1, new Intent(this, MainActivity.class).setAction(STOP), PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.ic_mic).setContentTitle("Listening and translating")
                .setContentText("The microphone is on. Tap Stop when you are done.")
                .setContentIntent(open).setOngoing(true).setShowWhen(false)
                .addAction(new Notification.Action.Builder(null, "Stop", stop).build()).build();
        try {
            if (Build.VERSION.SDK_INT >= 30) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE | ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            else startForeground(1, n);
        } catch (RuntimeException e) { // máy không cho (ví dụ quyền micro vừa bị rút)
            stopSelf();
            return START_NOT_STICKY;
        }
        if (wake == null) {
            wake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "TalkTranslate:listen");
            wake.acquire(6 * 3600 * 1000L); // chốt chặn; trang tự dừng sau 10 phút không có tiếng nói
        }
        return START_NOT_STICKY;
    }

    @Override public void onTaskRemoved(Intent i) { stopSelf(); }

    @Override public void onDestroy() {
        if (wake != null && wake.isHeld()) wake.release();
        wake = null;
        super.onDestroy();
    }
}
