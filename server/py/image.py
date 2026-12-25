import sys, warnings
from PIL import Image, ImageOps, ImageSequence
from pillow_heif import register_heif_opener

register_heif_opener()
Image.MAX_IMAGE_PIXELS = 50_000_000
warnings.simplefilter("error", Image.DecompressionBombWarning)

src, out, to = sys.argv[1:4]
ALLOWED = ["JPEG", "PNG", "WEBP", "GIF", "BMP", "TIFF", "HEIF", "AVIF", "ICO", "MPO"]
im = Image.open(src, formats=None)
if im.format not in ALLOWED:
    sys.exit("unsupported image")

frames = getattr(im, "n_frames", 1)
if frames > 1 and to in ("gif", "webp"):
    if frames * im.width * im.height > 150_000_000:
        sys.exit("animation too large")
    seq = [f.copy().convert("RGBA") for f in ImageSequence.Iterator(im)]
    seq[0].save(out, save_all=True, append_images=seq[1:], loop=im.info.get("loop", 0),
                duration=im.info.get("duration", 100), disposal=2)
    sys.exit(0)

def flat(img):
    """Put transparency on white, for formats that have none."""
    img = ImageOps.exif_transpose(img).convert("RGBA")
    bg = Image.new("RGB", img.size, "white")
    bg.paste(img, mask=img.getchannel("A"))
    return bg

if to == "pdf":
    if frames > 50:
        sys.exit("too many pages")
    pages = [flat(f.copy()) for f in ImageSequence.Iterator(im)] if im.format == "TIFF" else [flat(im)]
    pages[0].save(out, "PDF", save_all=True, append_images=pages[1:], resolution=150)
elif to in ("jpg", "bmp"):
    flat(im).save(out, quality=92)
elif to == "ico":
    img = ImageOps.exif_transpose(im).convert("RGBA")
    side = max(img.size)
    square = Image.new("RGBA", (side, side))
    square.paste(img, ((side - img.width) // 2, (side - img.height) // 2))
    square.resize((256, 256), Image.LANCZOS).save(out, sizes=[(16, 16), (32, 32), (48, 48), (256, 256)])
else:
    img = ImageOps.exif_transpose(im)
    if img.mode not in ("RGB", "RGBA", "L", "LA", "P"):
        img = img.convert("RGBA")
    img.save(out, quality=92)
