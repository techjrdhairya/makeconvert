import data from '../../server/formats.json';

export const GROUPS = data.groups;
const aliases = data.aliases as Record<string, string>;
export const extOf = (name: string) => { const e = name.includes('.') ? name.split('.').pop()!.toLowerCase() : ''; return Object.prototype.hasOwnProperty.call(aliases, e) ? aliases[e] : e; };
export const groupOf = (ext: string) => GROUPS.find(g => g.inputs.includes(ext));
export const outputsFor = (ext: string) => (groupOf(ext)?.outputs ?? []).filter(o => o !== ext);
export const ACCEPT = [...GROUPS.flatMap(g => g.inputs), ...Object.keys(aliases)].map(e => '.' + e).join(',');

const NAMES: Record<string, string> = { docx: 'Word (DOCX)', doc: 'Word 97 (DOC)', xlsx: 'Excel (XLSX)', xls: 'Excel 97 (XLS)', pptx: 'PowerPoint (PPTX)', ppt: 'PowerPoint 97 (PPT)', txt: 'Text (TXT)', md: 'Markdown', tiff: 'TIFF', webp: 'WebP' };
export const label = (ext: string) => NAMES[ext] ?? ext.toUpperCase();

/** Shortcut pages such as /mp4-to-mp3 */
export const POPULAR = [['mp4', 'mp3', 'MP4 to MP3'], ['docx', 'pdf', 'Word to PDF'], ['pdf', 'docx', 'PDF to Word'], ['doc', 'docx', 'DOC to DOCX'], ['jpg', 'png', 'JPG to PNG'], ['heic', 'jpg', 'HEIC to JPG'], ['mov', 'mp4', 'MOV to MP4'], ['pdf', 'jpg', 'PDF to JPG'], ['jpg', 'pdf', 'JPG to PDF'], ['xlsx', 'pdf', 'Excel to PDF'], ['pptx', 'pdf', 'PowerPoint to PDF'], ['wav', 'mp3', 'WAV to MP3']] as const;
