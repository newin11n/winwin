const escape = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export function renderSop(source, demo = false) {
  let html = '',
    paragraph = [],
    list = '',
    table = false,
    header = false;
  const flush = () => {
    if (paragraph.length) {
      html += '<p>' + paragraph.map(escape).join(' ') + '</p>';
      paragraph = [];
    }
    if (list) {
      html += '</' + list + '>';
      list = '';
    }
  };
  for (const line of source.split('\n')) {
    if (line.startsWith('|')) {
      flush();
      if (/^\|[\s:|\-]+\|$/.test(line)) continue;
      if (!table) {
        html += '<div class="table-wrap"><table>';
        table = true;
        header = true;
      }
      const tag = header ? 'th' : 'td';
      html +=
        '<tr>' +
        line
          .split('|')
          .slice(1, -1)
          .map((x) => '<' + tag + '>' + escape(x.trim()) + '</' + tag + '>')
          .join('') +
        '</tr>';
      header = false;
      continue;
    }
    if (table) {
      html += '</table></div>';
      table = false;
    }
    const heading = line.match(/^(#{1,3}) (.+)$/);
    if (heading) {
      flush();
      html +=
        '<h' +
        heading[1].length +
        (heading[1].length === 2
          ? ' id="section-' + (heading[2].match(/^\d+/)?.[0] || 'info') + '"'
          : '') +
        '>' +
        escape(heading[2]) +
        '</h' +
        heading[1].length +
        '>';
      continue;
    }
    if (/^(?:- |\d+\. )/.test(line)) {
      if (paragraph.length) {
        html += '<p>' + paragraph.map(escape).join(' ') + '</p>';
        paragraph = [];
      }
      const kind = /^\d+\. /.test(line) ? 'ol' : 'ul';
      if (list && list !== kind) {
        html += '</' + list + '>';
        list = '';
      }
      if (!list) {
        html += '<' + kind + '>';
        list = kind;
      }
      html += '<li>' + escape(line.replace(/^(?:- |\d+\. )/, '')) + '</li>';
      continue;
    }
    if (!line.trim()) flush();
    else {
      if (list) {
        html += '</' + list + '>';
        list = '';
      }
      paragraph.push(line);
    }
  }
  flush();
  if (table) html += '</table></div>';
  return (
    '<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Winwin — SOP งานหลังบ้าน ฉบับ 1.0</title><link rel="stylesheet" href="/reports.css"><script src="/payment-notice.js" defer></script></head><body><main class="report"><img class="logo" src="/winwin-logo.jpg" alt="Winwin"><p class="badge">' +
    (demo ? 'ตัวอย่างคู่มือ · ไม่มีข้อมูลผู้ใช้จริง' : 'คู่มือภายใน · สำหรับเจ้าหน้าที่ที่ได้รับสิทธิ์') +
    '</p><div class="controls"><button id="print-notice">พิมพ์ / บันทึก PDF</button><a href="' +
    (demo ? '/api/demo/sop' : '/api/admin/sop') +
    '?format=markdown">ดาวน์โหลด SOP (.md)</a><a href="' +
    (demo ? '/demo/admin' : '/admin') +
    '">กลับหลังบ้าน</a></div>' +
    '<nav class="sop-toc"><h2>สารบัญ</h2><ol>' +
    source
      .split('\n')
      .filter((l) => /^## \d+\./.test(l))
      .map(
        (l) =>
          '<li><a href="#section-' +
          l.match(/^## (\d+)/)[1] +
          '">' +
          escape(l.replace(/^## \d+\. /, '')) +
          '</a></li>',
      )
      .join('') +
    '</ol></nav>' +
    html +
    '</main></body></html>'
  );
}
