"""Generate blank, editable Word templates for all 10 resume designs (6 text, 4 with photo).
Run with: python scripts/generate_blank_docx.py
No third-party packages required.
"""
import os
import struct
import zipfile
import zlib
from xml.sax.saxutils import escape

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(HERE, "assets")
TEMPLATES = os.path.join(ASSETS, "templates")

BASE = {
    "modern": dict(font="Calibri", heading="2563EB", name="162033", title="2563EB",
                   muted="546276", body="243044", rule="D6E1F0", divider="2563EB",
                   align="left", name_size=44, title_size=24, heading_size=22,
                   layout="standard"),
    "classic": dict(font="Georgia", heading="1F2937", name="111827", title="374151",
                    muted="4B5563", body="1F2937", rule="374151", divider="1F2937",
                    align="center", name_size=48, title_size=22, heading_size=22,
                    layout="standard"),
    "minimal": dict(font="Calibri", heading="475569", name="0F172A", title="64748B",
                    muted="64748B", body="334155", rule="E2E8F0", divider="CBD5E1",
                    align="left", name_size=42, title_size=20, heading_size=18,
                    layout="standard"),
    "sidebar": dict(font="Calibri", heading="1E40AF", name="162033", title="1E40AF",
                    muted="475569", body="243044", rule="CBD5E1", divider="1E40AF",
                    align="left", name_size=40, title_size=22, heading_size=20,
                    layout="sidebar"),
    "executive": dict(font="Georgia", heading="8A6526", name="FFFFFF", title="E5C992",
                      muted="D7E0EC", body="243044", rule="E3D3B3", divider="B48A3E",
                      align="left", name_size=46, title_size=22, heading_size=22,
                      layout="standard", band="16233A"),
    "creative": dict(font="Calibri", heading="0F766E", name="134E4A", title="EA580C",
                     muted="546276", body="243044", rule="FED7AA", divider="F97316",
                     align="left", name_size=44, title_size=24, heading_size=22,
                     layout="standard", accent_bar="0F766E"),
}

THEMES = dict(BASE)
for key, base in [("modern-photo", "modern"), ("classic-photo", "classic"),
                  ("sidebar-photo", "sidebar"), ("executive-photo", "executive")]:
    variant = dict(BASE[base])
    variant["photo_pos"] = "sidebar" if base == "sidebar" else "header"
    THEMES[key] = variant


def placeholder_png(size=240):
    """Simple light-gray photo placeholder PNG with a camera glyph (pure stdlib)."""
    rows = []
    for y in range(size):
        row = bytearray()
        for x in range(size):
            border = x < 3 or y < 3 or x >= size - 3 or y >= size - 3
            body = 62 <= x <= 178 and 90 <= y <= 166
            bump = 96 <= x <= 144 and 74 <= y <= 90
            icon = body or bump
            lens = (x - 120) ** 2 + (y - 128) ** 2 <= 22 ** 2
            if border:
                c = (185, 197, 214)
            elif icon and lens:
                c = (234, 239, 246)
            elif icon:
                c = (203, 213, 229)
            else:
                c = (238, 242, 248)
            row.extend((*c, 255))
        rows.append(b"\x00" + bytes(row))

    def chunk(tag, data):
        return (struct.pack(">I", len(data)) + tag + data +
                struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) +
            chunk(b"IDAT", zlib.compress(b"".join(rows), 9)) + chunk(b"IEND", b""))


PLACEHOLDER_IMAGE = placeholder_png()


def para(text, bold=False, color=None, size=21, font=None, spacing=None,
         border=None, left_bar=None, align=None, shd=None, indent=0):
    rpr = "<w:rPr>"
    if font:
        rpr += f'<w:rFonts w:ascii="{font}" w:hAnsi="{font}" w:cs="{font}"/>'
    if bold:
        rpr += "<w:b/>"
    if color:
        rpr += f'<w:color w:val="{color}"/>'
    rpr += f'<w:sz w:val="{size}"/><w:szCs w:val="{size}"/></w:rPr>'
    ppr = "<w:pPr>"
    if align:
        ppr += f'<w:jc w:val="{align}"/>'
    if shd:
        ppr += f'<w:shd w:val="clear" w:fill="{shd}"/>'
    if spacing:
        ppr += f'<w:spacing {spacing}/>'
    if border:
        ppr += f'<w:pBdr><w:bottom w:val="single" w:sz="{border[1]}" w:space="4" w:color="{border[0]}"/></w:pBdr>'
    if left_bar:
        ppr += f'<w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="{left_bar}"/></w:pBdr>'
    if indent:
        ppr += f'<w:ind w:left="{indent}" w:hanging="{indent}"/>'
    ppr += "</w:pPr>"
    return f'<w:p>{ppr}<w:r>{rpr}<w:t xml:space="preserve">{escape(text)}</w:t></w:r></w:p>'


def image_para(align="center"):
    cx = 960120
    return (
        f'<w:p><w:pPr><w:jc w:val="{align}"/></w:pPr><w:r><w:drawing>'
        f'<wp:inline distT="0" distB="0" distL="0" distR="0">'
        f'<wp:extent cx="{cx}" cy="{cx}"/><wp:effectExtent l="0" t="0" r="0" b="0"/>'
        '<wp:docPr id="1" name="Profile photo"/><wp:cNvGraphicFramePr/>'
        '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">'
        '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">'
        '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">'
        '<pic:nvPicPr><pic:cNvPr id="0" name="photo.png"/><pic:cNvPicPr/></pic:nvPicPr>'
        '<pic:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
        f'<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="{cx}" cy="{cx}"/></a:xfrm>'
        '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>'
        '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'
    )


def dual_para(left, right, t):
    dark_name = "162033" if t["name"] == "FFFFFF" else t["name"]
    left_rpr = (f'<w:rPr><w:b/><w:color w:val="{dark_name}"/>'
                '<w:sz w:val="21"/><w:szCs w:val="21"/></w:rPr>')
    right_rpr = (f'<w:rPr><w:color w:val="{t["muted"]}"/>'
                 '<w:sz w:val="19"/><w:szCs w:val="19"/></w:rPr>')
    return (
        '<w:p><w:pPr><w:tabs><w:tab w:val="right" w:pos="9638"/></w:tabs>'
        '<w:spacing after="40"/></w:pPr>'
        f'<w:r>{left_rpr}<w:t xml:space="preserve">{escape(left)}</w:t></w:r>'
        f'<w:r>{right_rpr}<w:tab/><w:t xml:space="preserve">{escape(right)}</w:t></w:r></w:p>'
    )


def header_paragraphs(t):
    common = dict(font=t["font"], align=t["align"], shd=t.get("band"))
    return "".join([
        para("[YOUR NAME]", bold=True, color=t["name"], size=t["name_size"],
             spacing='before="100" after="60"', **common),
        para("[JOB TITLE]", bold=True, color=t["title"], size=t["title_size"],
             spacing='after="120"', **common),
        para("[email@example.com]  •  [+1 (555) 123-4567]  •  [City, State]  •  [linkedin.com/in/yourname]",
             color=t["muted"], size=19, spacing='after="160"',
             border=(t["divider"], 10), **common),
    ])


def header_block(t):
    inner = header_paragraphs(t)
    if t.get("photo_pos") != "header":
        return inner
    band_shd = f'<w:shd w:val="clear" w:fill="{t["band"]}"/>' if t.get("band") else ""
    return (
        '<w:tbl><w:tblPr><w:tblW w:w="9638" w:type="dxa"/><w:tblLayout w:type="fixed"/>'
        '<w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/>'
        '<w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders>'
        '<w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/>'
        '<w:bottom w:w="0" w:type="dxa"/><w:right w:w="140" w:type="dxa"/></w:tblCellMar></w:tblPr>'
        '<w:tblGrid><w:gridCol w:w="8138"/><w:gridCol w:w="1500"/></w:tblGrid>'
        f'<w:tr><w:tc><w:tcPr><w:tcW w:w="8138" w:type="dxa"/>{band_shd}</w:tcPr>{inner}</w:tc>'
        f'<w:tc><w:tcPr><w:tcW w:w="1500" w:type="dxa"/>{band_shd}</w:tcPr>{image_para()}</w:tc></w:tr></w:tbl>'
    )


def section(title, t, in_sidebar=False):
    opts = dict(font=t["font"], bold=True, color=t["heading"], size=t["heading_size"],
                spacing='before="220" after="100"', border=(t["rule"], 6))
    if t.get("accent_bar") and not in_sidebar:
        opts["left_bar"] = t["accent_bar"]
    out = [para(title.upper(), **opts)]
    if title == "Professional Summary":
        out.append(para("Write 2–3 sentences about your experience, strengths, and what you are looking for.",
                        font=t["font"], color=t["body"], spacing='after="100"'))
    elif title == "Skills":
        out.append(para("[Skill 1]  •  [Skill 2]  •  [Skill 3]  •  [Skill 4]  •  [Skill 5]",
                        font=t["font"], color=t["body"], spacing='after="100"'))
    elif title == "Certifications & Extras":
        out.append(para("•  Optional: certifications, projects, volunteer work, or languages.",
                        font=t["font"], color=t["body"], indent=240, spacing='after="40"'))
    elif title == "Work Experience":
        items = [
            ("[Job Title] — [Company]", "[Month Year – Present]",
             ["Describe a key achievement or responsibility (one line per bullet).",
              "Include results or numbers where you can, e.g. 'Improved load time by 25%'."]),
            ("[Previous Job Title] — [Previous Company]", "[Month Year – Month Year]",
             ["Add another achievement or responsibility."]),
        ]
        for head, dates, bullets in items:
            if in_sidebar:
                out.append(para(head, font=t["font"], bold=True, color="162033", spacing='after="40"'))
                out.append(para(dates, font=t["font"], color=t["muted"], size=19, spacing='after="40"'))
            else:
                out.append(dual_para(head, dates, t))
            for b in bullets:
                out.append(para("•  " + b, font=t["font"], color=t["body"], indent=240, spacing='after="40"'))
            out.append(para("", spacing='after="60"'))
    elif title == "Education":
        if in_sidebar:
            out.append(para("[Degree / Qualification] — [School / University]", font=t["font"], bold=True, color="162033", spacing='after="40"'))
            out.append(para("[Year – Year]", font=t["font"], color=t["muted"], size=19, spacing='after="40"'))
        else:
            out.append(dual_para("[Degree / Qualification] — [School / University]", "[Year – Year]", t))
        out.append(para("•  Optional: honors, relevant coursework, or activities.",
                        font=t["font"], color=t["body"], indent=240, spacing='after="40"'))
    return "".join(out)


def build_document(t):
    has_photo = bool(t.get("photo_pos"))
    if t["layout"] == "sidebar":
        left = image_para() if t.get("photo_pos") == "sidebar" else ""
        left += para("CONTACT", font=t["font"], bold=True, color=t["heading"], size=20,
                     spacing='before="100" after="80"', border=(t["rule"], 6))
        for line in ["[email@example.com]", "[+1 (555) 123-4567]", "[City, State]", "[linkedin.com/in/yourname]"]:
            left += para(line, font=t["font"], color=t["muted"], size=19, spacing='after="60"')
        left += section("Skills", t, True) + section("Certifications & Extras", t, True)
        right = header_paragraphs(t)
        for name in ["Professional Summary", "Work Experience", "Education"]:
            right += section(name, t)
        body = (
            '<w:tbl><w:tblPr><w:tblW w:w="9638" w:type="dxa"/><w:tblLayout w:type="fixed"/>'
            '<w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/>'
            '<w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders>'
            '<w:tblCellMar><w:top w:w="160" w:type="dxa"/><w:left w:w="180" w:type="dxa"/>'
            '<w:bottom w:w="160" w:type="dxa"/><w:right w:w="180" w:type="dxa"/></w:tblCellMar></w:tblPr>'
            '<w:tblGrid><w:gridCol w:w="2700"/><w:gridCol w:w="6938"/></w:tblGrid>'
            '<w:tr><w:tc><w:tcPr><w:tcW w:w="2700" w:type="dxa"/>'
            '<w:shd w:val="clear" w:fill="F1F5FB"/></w:tcPr>' + left + '</w:tc>'
            '<w:tc><w:tcPr><w:tcW w:w="6938" w:type="dxa"/></w:tcPr>' + right + '</w:tc></w:tr></w:tbl>'
        )
    else:
        body = header_block(t)
        for name in ["Professional Summary", "Work Experience", "Education", "Skills", "Certifications & Extras"]:
            body += section(name, t)

    ns = (' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
          ' xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"'
          ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"'
          ' xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"') if has_photo else ""
    return (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        f'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"{ns}>'
        f'<w:body>{body}'
        '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>'
        '<w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" '
        'w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>'
        '</w:body></w:document>'
    )


def write_docx(path, t):
    has_photo = bool(t.get("photo_pos"))
    document_xml = build_document(t)
    styles_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
        '<w:docDefaults><w:rPrDefault><w:rPr>'
        f'<w:rFonts w:ascii="{t["font"]}" w:hAnsi="{t["font"]}" w:cs="{t["font"]}"/>'
        '<w:sz w:val="21"/><w:szCs w:val="21"/><w:color w:val="243044"/>'
        '</w:rPr></w:rPrDefault></w:docDefaults>'
        '<w:style w:type="paragraph" w:default="1" w:styleId="Normal">'
        '<w:name w:val="Normal"/><w:qFormat/></w:style>'
        '</w:styles>'
    )
    png_default = '<Default Extension="png" ContentType="image/png"/>' if has_photo else ""
    content_types = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>' + png_default +
        '<Override PartName="/word/document.xml" '
        'ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
        '<Override PartName="/word/styles.xml" '
        'ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>'
        '</Types>'
    )
    root_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" '
        'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" '
        'Target="word/document.xml"/></Relationships>'
    )
    image_rel = ('<Relationship Id="rId2" '
                 'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" '
                 'Target="media/image1.png"/>') if has_photo else ""
    doc_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" '
        'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" '
        'Target="styles.xml"/>' + image_rel + '</Relationships>'
    )
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", content_types)
        z.writestr("_rels/.rels", root_rels)
        z.writestr("word/document.xml", document_xml)
        z.writestr("word/_rels/document.xml.rels", doc_rels)
        z.writestr("word/styles.xml", styles_xml)
        if has_photo:
            z.writestr("word/media/image1.png", PLACEHOLDER_IMAGE)
    print("Created", path)


for key, theme in THEMES.items():
    write_docx(os.path.join(TEMPLATES, f"{key}-resume-template.docx"), theme)

# Keep the original canonical blank Word file for existing links
write_docx(os.path.join(ASSETS, "Unlimited-Resume-Template.docx"), THEMES["modern"])
