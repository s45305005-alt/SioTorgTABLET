package com.siotorg.app;

import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.util.Base64;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Відправка файлів (PNG-чеків) у вибрану програму друку (напр. застосунок термопринтера «синій котик»). */
@CapacitorPlugin(name = "ShareToApp")
public class ShareToAppPlugin extends Plugin {

    /** Список програм, які вміють приймати зображення через «Поділитися». */
    @PluginMethod
    public void listTargets(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_SEND);
        i.setType("image/png");
        PackageManager pm = getContext().getPackageManager();
        List<ResolveInfo> list = pm.queryIntentActivities(i, 0);
        JSArray arr = new JSArray();
        Set<String> seen = new HashSet<>();
        for (ResolveInfo r : list) {
            String pkg = r.activityInfo.packageName;
            if (!seen.add(pkg)) continue;
            JSObject o = new JSObject();
            o.put("pkg", pkg);
            o.put("label", r.loadLabel(pm).toString());
            arr.put(o);
        }
        JSObject res = new JSObject();
        res.put("targets", arr);
        call.resolve(res);
    }

    /** files: [{b64, name, mime}], pkg: пакет програми або "" (тоді системне вікно вибору). */
    @PluginMethod
    public void shareFiles(PluginCall call) {
        try {
            JSArray files = call.getArray("files");
            String pkg = call.getString("pkg", "");
            File dir = new File(getContext().getCacheDir(), "receipts");
            dir.mkdirs();
            ArrayList<Uri> uris = new ArrayList<>();
            String mime = "image/png";
            for (int k = 0; k < files.length(); k++) {
                JSONObject f = files.getJSONObject(k);
                mime = f.optString("mime", "image/png");
                byte[] data = Base64.decode(f.getString("b64"), Base64.DEFAULT);
                File out = new File(dir, System.currentTimeMillis() + "_" + k + "_" + f.optString("name", "receipt.png"));
                FileOutputStream os = new FileOutputStream(out);
                os.write(data);
                os.close();
                uris.add(FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", out));
            }
            Intent it;
            if (uris.size() == 1) {
                it = new Intent(Intent.ACTION_SEND);
                it.putExtra(Intent.EXTRA_STREAM, uris.get(0));
            } else {
                it = new Intent(Intent.ACTION_SEND_MULTIPLE);
                it.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
            }
            it.setType(mime);
            ClipData clip = ClipData.newRawUri("", uris.get(0));
            for (int k = 1; k < uris.size(); k++) clip.addItem(new ClipData.Item(uris.get(k)));
            it.setClipData(clip);
            it.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            if (pkg != null && !pkg.isEmpty()) {
                it.setPackage(pkg);
                for (Uri u : uris) getContext().grantUriPermission(pkg, u, Intent.FLAG_GRANT_READ_URI_PERMISSION);
                getContext().startActivity(it);
            } else {
                Intent ch = Intent.createChooser(it, "Друк");
                ch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(ch);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }
}
