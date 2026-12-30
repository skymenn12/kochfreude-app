package de.kochfreude.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import org.junit.Test;
import static org.junit.Assert.*;

/** Exercises the actual Capacitor PluginCall getters on the JVM without Android's JSON stubs. */
public class BackupExportLengthTest {
    public static class Data extends JSObject {
        Object value;
        @Override public Object opt(String name) { return value; }
    }

    private PluginCall call(Object value) throws Exception {
        // Android's mocked JSONObject constructor throws on the host JVM; bypass only
        // that constructor, not PluginCall or its actual getter implementation.
        Class<?> unsafe = Class.forName("sun.misc.Unsafe");
        Field f = unsafe.getDeclaredField("theUnsafe");
        f.setAccessible(true);
        Data data = (Data) unsafe.getMethod("allocateInstance", Class.class).invoke(f.get(null), Data.class);
        data.value = value;
        return new PluginCall(null, "BackupExport", "1", "save", data);
    }

    private Long length(PluginCall call) throws Exception {
        Method m;
        try { m = BackupExportPlugin.class.getDeclaredMethod("readLength", PluginCall.class); }
        catch (NoSuchMethodException e) { throw new AssertionError("save and callback need a shared lossless length reader", e); }
        m.setAccessible(true);
        return (Long) m.invoke(null, call);
    }

    @Test public void integerFromBridgeIsAcceptedDespiteCapacitorGetLong() throws Exception {
        PluginCall call = call(Integer.valueOf(156081));
        assertNull(call.getLong("length"));
        assertEquals(Long.valueOf(156081), length(call));
    }

    @Test public void onlyIntegerAndLongInAllowedRangeAreAccepted() throws Exception {
        assertEquals(Long.valueOf(0), length(call(0)));
        assertEquals(Long.valueOf(268435456), length(call(268435456)));
        assertEquals(Long.valueOf(156081), length(call(156081L)));
        assertNull(length(call(-1)));
        assertNull(length(call(268435457L)));
        assertNull(length(call(Long.MAX_VALUE)));
        assertNull(length(call(156081.0)));
        assertNull(length(call(156081.5)));
        assertNull(length(call("156081")));
        assertNull(length(call(null)));
    }
}
