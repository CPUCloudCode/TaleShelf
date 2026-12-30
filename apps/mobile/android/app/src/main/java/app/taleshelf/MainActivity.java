package app.taleshelf;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.CookieManager;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** The System Bars plugin only passes on the safe areas when the app draws edge to edge. */
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Android repeats the first intent when it restores the app or reopens it from the recents
        // list. The link in it was opened back then; now the app starts normally.
        boolean fromRecents = (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        if (savedInstanceState != null || fromRecents) setIntent(new Intent(getIntent()).setData(null));
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }

    /**
     * The WebView writes cookies to disk only every few seconds. Leaving the app (and having it
     * closed from the recents list) right after signing in would otherwise lose the session.
     */
    @Override
    public void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }
}
