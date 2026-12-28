package app.taleshelf;

import android.os.Bundle;
import android.webkit.CookieManager;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** The System Bars plugin only passes on the safe areas when the app draws edge to edge. */
    @Override
    protected void onCreate(Bundle savedInstanceState) {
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
