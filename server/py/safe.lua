-- Markdown may not pull in other files or web links: keep only the caption of images, drop raw code.
function Image(el) return el.caption end
function RawInline() return {} end
function RawBlock() return {} end
