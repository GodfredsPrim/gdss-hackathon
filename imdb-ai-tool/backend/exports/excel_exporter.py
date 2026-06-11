import io
import pandas as pd
from openpyxl import Workbook
from openpyxl.styles import PatternFill, Font, Alignment, Border, Side
from datetime import datetime

# Exact 13 required column names and their Python-model keys
COLUMN_HEADERS = [
    "ITEM_NAME", "BARCODE", "MANUFACTURER", "BRAND", "WEIGHT",
    "PACKAGING TYPE", "COUNTRY", "VARIANT", "TYPE",
    "FRAGRANCE_FLAVOR", "PROMOTION", "ADDONS", "TAGLINE",
]
COLUMN_KEYS = [
    "item_name", "barcode", "manufacturer", "brand", "weight",
    "packaging_type", "country", "variant", "type_",
    "fragrance_flavor", "promotion", "addons", "tagline",
]

_THIN = Border(
    left=Side(style="thin", color="CCCCCC"),
    right=Side(style="thin", color="CCCCCC"),
    top=Side(style="thin", color="CCCCCC"),
    bottom=Side(style="thin", color="CCCCCC"),
)


def _conf_fill(score: float) -> PatternFill:
    if score >= 90:
        return PatternFill(start_color="C6EFCE", end_color="C6EFCE", fill_type="solid")
    if score >= 70:
        return PatternFill(start_color="FFEB9C", end_color="FFEB9C", fill_type="solid")
    return PatternFill(start_color="FFC7CE", end_color="FFC7CE", fill_type="solid")


def _product_row(p: dict) -> list:
    row = []
    for key in COLUMN_KEYS:
        val = p.get(key, "")
        if val is None:
            val = ""
        row.append(val)
    return row


def export_to_excel(products: list[dict]) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "IMDB Records"

    # Title banner
    ws.append([f"IMDB AI Auto-Fill Pro — Export  |  {datetime.now().strftime('%Y-%m-%d %H:%M')}  |  {len(products)} records"])
    ws.merge_cells("A1:N1")
    ws["A1"].font = Font(bold=True, size=13, color="1F4E79", name="Calibri")
    ws["A1"].alignment = Alignment(horizontal="center", vertical="center")
    ws["A1"].fill = PatternFill(start_color="DEEAF1", end_color="DEEAF1", fill_type="solid")
    ws.row_dimensions[1].height = 32
    ws.append([])

    # Header row
    header_row_idx = 3
    ws.append(COLUMN_HEADERS)
    for col_idx, h in enumerate(COLUMN_HEADERS, 1):
        cell = ws.cell(row=header_row_idx, column=col_idx)
        cell.value = h
        cell.fill = PatternFill(start_color="1F4E79", end_color="1F4E79", fill_type="solid")
        cell.font = Font(bold=True, color="FFFFFF", size=11, name="Calibri")
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = _THIN
    ws.row_dimensions[header_row_idx].height = 38

    # Data rows
    for row_idx, product in enumerate(products, header_row_idx + 1):
        row_data = _product_row(product)
        for col_idx, value in enumerate(row_data, 1):
            cell = ws.cell(row=row_idx, column=col_idx, value=value)
            cell.border = _THIN
            cell.alignment = Alignment(vertical="center", wrap_text=True)
            cell.font = Font(name="Calibri", size=10)
            if row_idx % 2 == 0:
                cell.fill = PatternFill(start_color="F5F9FD", end_color="F5F9FD", fill_type="solid")

        # confidence colour on item_name column (col 1) and whole row tint
        conf = product.get("confidence_score") or 0
        ws.cell(row=row_idx, column=1).fill = _conf_fill(float(conf))
        ws.row_dimensions[row_idx].height = 22

    # Column widths
    widths = [45, 18, 28, 20, 12, 18, 14, 16, 18, 18, 20, 22, 35]
    for col_idx, w in enumerate(widths, 1):
        ws.column_dimensions[ws.cell(row=header_row_idx, column=col_idx).column_letter].width = w

    ws.freeze_panes = f"A{header_row_idx + 1}"

    # Summary sheet
    ws2 = wb.create_sheet("Summary")
    ws2["A1"].value = "Export Summary"
    ws2["A1"].font = Font(bold=True, size=13, color="1F4E79")
    rows = [
        ("Total Records", len(products)),
        ("Approved", sum(1 for p in products if p.get("status") == "approved")),
        ("Pending Review", sum(1 for p in products if p.get("status") == "pending")),
        ("Rejected", sum(1 for p in products if p.get("status") == "rejected")),
        ("", ""),
        ("Avg Confidence", f"{(sum(p.get('confidence_score') or 0 for p in products) / max(len(products), 1)):.1f}%"),
        ("High (≥90%)", sum(1 for p in products if (p.get("confidence_score") or 0) >= 90)),
        ("Medium (70–89%)", sum(1 for p in products if 70 <= (p.get("confidence_score") or 0) < 90)),
        ("Low (<70%)", sum(1 for p in products if (p.get("confidence_score") or 0) < 70)),
    ]
    for i, (label, val) in enumerate(rows, 3):
        ws2.cell(row=i, column=1, value=label).font = Font(bold=True, name="Calibri")
        ws2.cell(row=i, column=2, value=val).font = Font(name="Calibri")
    ws2.column_dimensions["A"].width = 22
    ws2.column_dimensions["B"].width = 14

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return buf.getvalue()


def export_to_csv(products: list[dict]) -> bytes:
    rows = [{h: (p.get(k) or "") for h, k in zip(COLUMN_HEADERS, COLUMN_KEYS)} for p in products]
    df = pd.DataFrame(rows, columns=COLUMN_HEADERS)
    buf = io.BytesIO()
    df.to_csv(buf, index=False, encoding="utf-8-sig")
    buf.seek(0)
    return buf.getvalue()


def build_submission_df(products: list[dict]) -> pd.DataFrame:
    rows = [{h: (p.get(k) or "") for h, k in zip(COLUMN_HEADERS, COLUMN_KEYS)} for p in products]
    return pd.DataFrame(rows, columns=COLUMN_HEADERS)
