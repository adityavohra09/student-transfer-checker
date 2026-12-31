"""Reads rows from an .xlsx file with nothing to install."""
import re
import xml.etree.ElementTree as ET
import zipfile

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


def read_sheets(path):
    """Yields every sheet as an iterator of dicts, using its first row as the column names."""
    with zipfile.ZipFile(path) as book:
        strings = []
        for _, node in ET.iterparse(book.open("xl/sharedStrings.xml")):
            if node.tag == NS + "si":
                strings.append("".join(text.text or "" for text in node.iter(NS + "t")))
                node.clear()
        sheets = [name for name in book.namelist() if re.fullmatch(r"xl/worksheets/sheet\d+\.xml", name)]
        for sheet in sorted(sheets):
            yield read_rows(book.open(sheet), strings)


def read_rows(sheet, strings):
    names = None
    for _, node in ET.iterparse(sheet):
        if node.tag != NS + "row":
            continue
        cells = {}
        for cell in node:
            value = cell.find(NS + "v")
            if value is not None:
                text = strings[int(value.text)] if cell.get("t") == "s" else value.text
                cells[re.match("[A-Z]+", cell.get("r")).group()] = text
        node.clear()
        if names is None:
            names = cells
        else:
            yield {names[column]: text for column, text in cells.items() if column in names}
