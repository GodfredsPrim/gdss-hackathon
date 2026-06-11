import re
from pathlib import Path


def group_images_by_product(folder: str | Path) -> dict[str, list[Path]]:
    """
    Group image files by product prefix.
    Filenames follow pattern: S<digits>_<digits>.jpg
    Returns dict mapping product_key -> sorted list of image paths.
    """
    folder = Path(folder)
    groups: dict[str, list[Path]] = {}
    pattern = re.compile(r"^(S\d+)_", re.IGNORECASE)

    for img_path in sorted(folder.iterdir()):
        if img_path.suffix.lower() not in (".jpg", ".jpeg", ".png", ".webp"):
            continue
        m = pattern.match(img_path.name)
        if m:
            key = m.group(1).upper()
            groups.setdefault(key, []).append(img_path)
        else:
            # fallback: filename stem is the key
            groups.setdefault(img_path.stem, []).append(img_path)

    return groups
