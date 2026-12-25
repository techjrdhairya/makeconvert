import sys, logging
from pdf2docx import Converter

logging.disable(logging.INFO)
src, out = sys.argv[1:3]
cv = Converter(src)
try:
    if len(cv.fitz_doc) > 100:
        sys.exit("too many pages")
    cv.convert(out, multi_processing=False)
finally:
    cv.close()
