#!/usr/bin/env python3
"""Generate synthetic German recipe OCR fixtures with Pillow and DejaVu Sans."""
from pathlib import Path
import json
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
regular = ImageFont.truetype(FONT, 30)
title = ImageFont.truetype(FONT, 38)

cases = {
    "gerade": [["Kartoffelsuppe", "Zutaten", "500 g Kartoffeln", "2 Möhren", "1 Zwiebel", "750 ml Gemüsebrühe", "Zubereitung", "Gemüse würfeln und 20 Minuten kochen."]],
    "schraeg": [["Apfelpfannkuchen", "Zutaten", "2 Äpfel", "150 g Mehl", "200 ml Milch", "2 Eier", "Zubereitung", "Teig rühren und Äpfel darin backen."]],
    "schatten": [["Linsensalat", "Zutaten", "200 g Linsen", "1 rote Paprika", "2 EL Olivenöl", "1 EL Zitronensaft", "Zubereitung", "Linsen kochen und alles vermengen."]],
    "zweispaltig": [["Kräuterquark", "Zutaten", "250 g Quark", "3 EL Milch", "1 Bund Schnittlauch"], ["Zubereitung", "Kräuter klein schneiden.", "Alles verrühren.", "Mit Salz abschmecken."]],
    "mengen": [["Haferbrei", "Zutaten", "1/2 Liter Milch", "1,5 EL Honig", "100 g Haferflocken", "1 Prise Salz", "2 TL Zimt", "Zubereitung", "Alles 5 Minuten unter Rühren kochen."]],
}
reference = {}
for name, columns in cases.items():
    image = Image.new("RGB", (1400, 900), "white")
    draw = ImageDraw.Draw(image)
    for col, lines in enumerate(columns):
        x = 70 + col * 690
        for row, line in enumerate(lines):
            draw.text((x, 65 + row * 72), line, font=title if row == 0 and col == 0 else regular, fill=(20, 20, 20))
    if name == "schraeg":
        image = image.rotate(7, resample=Image.Resampling.BICUBIC, expand=False, fillcolor="white")
    if name == "schatten":
        # Dark translucent band simulates uneven illumination without hiding text.
        overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
        odraw = ImageDraw.Draw(overlay)
        odraw.polygon([(480, 0), (1030, 0), (860, 900), (310, 900)], fill=(25, 30, 40, 100))
        image = Image.alpha_composite(image.convert("RGBA"), overlay).convert("RGB")
    image.save(HERE / f"{name}.png", optimize=True)
    reference[f"{name}.png"] = {"columns_in_reading_order": columns, "text": "\n".join(line for column in columns for line in column)}
(HERE / "ground-truth.json").write_text(json.dumps(reference, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
