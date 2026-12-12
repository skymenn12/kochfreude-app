package de.kochfreude.app;

import java.util.List;

/** Uses the platform text API when present, without requiring a newer compile SDK. */
final class PdfTextLayer {
    private static final int MAX_TEXT_LENGTH = 1000000;

    /** Returns null when OCR is safer or the platform API is unavailable. */
    static String extract(Object page) {
        try {
            // Image-only scans often have a page number or other small text layer.
            // Never skip OCR on a page containing any image, even a decorative one.
            Object images = page.getClass().getMethod("getImageContents").invoke(page);
            if (!(images instanceof List) || !((List<?>) images).isEmpty()) return null;
            Object contents = page.getClass().getMethod("getTextContents").invoke(page);
            if (!(contents instanceof List)) return null;
            StringBuilder result = new StringBuilder();
            for (Object content : (List<?>) contents) {
                Object value = content.getClass().getMethod("getText").invoke(content);
                if (!(value instanceof String)) return null;
                String text = ((String) value).trim();
                if (text.isEmpty()) continue;
                if (result.length() + (long) text.length() + 1 > MAX_TEXT_LENGTH) return null;
                if (result.length() != 0) result.append('\n');
                result.append(text);
            }
            int letters = 0, bad = 0;
            for (int i = 0; i < result.length(); i++) {
                char c = result.charAt(i);
                if (Character.isLetterOrDigit(c)) letters++;
                if (c == '\ufffd' || (Character.isISOControl(c) && !Character.isWhitespace(c))) bad++;
            }
            if (letters < 40 || bad * 20L > result.length()) return null;
            return result.toString();
        } catch (ReflectiveOperationException | RuntimeException | LinkageError e) {
            return null;
        }
    }
}
