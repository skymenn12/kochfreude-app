package de.kochfreude.app;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;

/** Standalone JVM test; does not need Android or downloaded JUnit. */
public class PdfTextLayerTest {
    public static class TextContent {
        final String text;
        TextContent(String text) { this.text = text; }
        public String getText() { return text; }
    }
    public static class Page {
        public List<?> images = Collections.emptyList();
        public List<?> texts = Collections.singletonList(new TextContent("Ein längeres Rezept mit Zutaten und mehreren Zubereitungsschritten für einen Kuchen."));
        public List<?> getImageContents() { return images; }
        public List<?> getTextContents() { return texts; }
    }
    private static void check(boolean value) { if (!value) throw new AssertionError(); }
    public static void main(String[] args) {
        Page p = new Page();
        check(PdfTextLayer.extract(p).contains("Zutaten"));
        p.images = Collections.singletonList(new Object());
        check(PdfTextLayer.extract(p) == null);
        p.images = Collections.emptyList();
        p.texts = Arrays.asList(new TextContent("1"));
        check(PdfTextLayer.extract(p) == null);
        p.texts = Collections.emptyList();
        check(PdfTextLayer.extract(p) == null);
        p.texts = Collections.singletonList(new TextContent("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" + "\ufffd\ufffd\ufffd\ufffd"));
        check(PdfTextLayer.extract(p) == null);
        check(PdfTextLayer.extract(new Object()) == null);
        System.out.println("PdfTextLayerTest passed");
    }
}
