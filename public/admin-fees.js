(() => {
  const labels = {
    title: ['แผนแบ่งเงินบริษัทและผู้รับงาน', 'Company / partner allocation plan', '公司与接单者分账计划'],
    projected: [
      'ตัวเลขประมาณการ ยังไม่มีเงินรับหรือโอนจริง',
      'Projections only; no funds collected or transferred',
      '仅为预计金额，尚未实际收款或转账',
    ],
    fee: [
      'ค่าบริการที่หักรวม VAT เมื่อจดทะเบียนแล้ว',
      'Total platform deduction incl. VAT when registered',
      '平台扣费总额，注册后含增值税',
    ],
    company: [
      'ส่วนของบริษัท ไม่รวม VAT และยังไม่หักต้นทุน',
      'Company portion excluding VAT, before costs',
      '公司部分，不含增值税、未扣成本',
    ],
    vat: ['VAT ภายในค่าบริการบริษัท', 'VAT within company fee', '公司费用中的增值税'],
    partner: [
      'ส่วนของผู้รับงาน ก่อนหักภาษี ณ ที่จ่าย',
      'Partner portion before withholding tax',
      '接单者部分（预扣税前）',
    ],
    pending: [
      'รอผู้ทำบัญชียืนยันสถานะ VAT',
      'Accountant confirmation of VAT status pending',
      '待会计确认增值税状态',
    ],
    policy: ['ตั้งค่าค่าบริการสำหรับข้อเสนอใหม่', 'Fee policy for new quotes', '新报价的费用政策'],
    percent: ['ค่าบริการรวม (%)', 'Total platform fee (%)', '平台费用总比例（%）'],
    vatStatus: ['สถานะ VAT ของบริษัท', 'Company VAT registration', '公司增值税注册状态'],
    unknown: ['ยังไม่ยืนยัน', 'Not confirmed', '未确认'],
    registered: ['จดทะเบียน VAT แล้ว', 'VAT registered', '已注册增值税'],
    unregistered: [
      'ยังไม่จด VAT (ผู้ทำบัญชียืนยันแล้ว)',
      'Not VAT registered (accountant confirmed)',
      '未注册增值税（会计已确认）',
    ],
    taxId: [
      'เลขผู้เสียภาษีบริษัท 13 หลัก (กรณีจด VAT)',
      '13-digit company tax ID (if VAT registered)',
      '公司 13 位税号（已注册时填写）',
    ],
    reference: [
      'เอกสารอ้างอิงการตรวจสถานะภาษี',
      'Tax-status review document reference',
      '税务状态审核文件引用',
    ],
    note: ['เหตุผลการเปลี่ยนนโยบาย', 'Reason for policy change', '政策变更原因'],
    save: ['บันทึกนโยบายใหม่', 'Save new policy', '保存新政策'],
    rules: [
      'รวม VAT เมื่อจดทะเบียนแล้ว · ไม่คิด GP กับทิปหรือเงินซื้อสินค้าแทน · ต้นทุนรับชำระปกติให้บริษัทรับผิดชอบ',
      'Inclusive of VAT when registered. Tips and purchase reimbursements are outside the fee base; the company bears standard processing costs.',
      '注册后含增值税；小费及代购物款不计入扣费基数，常规支付成本由公司承担。',
    ],
    hold: [
      'รอบหลักรายสัปดาห์ · ตัดยอดอาทิตย์ 23:59 น. วางแผนจ่ายพุธถัดไป (เวลาไทย) งานต้องจบและผ่าน 48 ชั่วโมงก่อนตัดยอด ต้องรับเงินแล้ว ตรวจภาษี/บัญชีผ่าน และไม่มีข้อพิพาท วันหยุดเลื่อนไปวันทำการตามผู้ให้บริการ ปัจจุบันยังไม่โอนเงินจริง',
      'Default: weekly. Sunday 23:59 cutoff; planned payout the following Wednesday (Bangkok time). Completion must clear 48 hours before cutoff. Settled funds, tax/bank approval and no disputes are required. Holidays move to the next business day subject to the provider. Real payouts remain disabled.',
      '默认每周结算：曼谷时间周日 23:59 截止，计划下周三付款。工作须在截止前完成并经过 48 小时审核，且已收款、税务与银行审核通过、无争议。节假日按服务商规则顺延工作日，目前不实际转账。',
    ],
    locked: [
      'การเปลี่ยนนโยบายไม่แก้ยอดของข้อเสนอหรือการจองเดิม ต้องตรวจภาษี ณ จุดเกิดภาษีจริงอีกครั้งก่อนออกเอกสาร',
      'Policy changes do not rewrite existing quote/booking plans. Revalidate tax at the actual tax point before issuing documents.',
      '政策变更不改写既有报价及预约计划；开票前须按实际纳税时点复核。',
    ],
    wht: [
      'ยังไม่หักภาษี ณ ที่จ่ายอัตโนมัติ ต้องตรวจผู้จ่าย ผู้รับ ประเภทเงินได้ และสัญญาก่อน',
      'Withholding is not automatic; payer, payee, income type and contracts require review.',
      '不自动预扣税，须先审核付款方、收款方、收入类型及合同。',
    ],
  };
  const esc = (v) =>
    String(v ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  function render(data, lang) {
    if (!data) return '';
    const i = { th: 0, en: 1, zh: 2 }[lang] ?? 0,
      t = (k) => labels[k][i],
      p = data.policy,
      tot = data.projectedTotals,
      money = (v) =>
        new Intl.NumberFormat(lang === 'th' ? 'th-TH' : lang === 'zh' ? 'zh-CN' : 'en-GB', {
          style: 'currency',
          currency: 'THB',
        }).format(v / 100);
    return `<section class="market-card fee-panel"><h2>${t('title')}</h2><p class="notice">${t('projected')}</p>${[
      ['fee', tot.feeGross],
      ['company', tot.unresolvedTax ? null : tot.companyRevenue],
      ['vat', tot.unresolvedTax ? null : tot.feeVat],
      ['partner', tot.workerBeforeWithholding],
    ]
      .map(
        ([label, value]) =>
          `<div class="row"><span>${t(label)}</span><strong>${value === null ? t('pending') : money(value)}</strong></div>`,
      )
      .join(
        '',
      )}<p class="footnote">${t('wht')}</p><p>${p.feeBps / 100}% · ${t('rules')}</p><p>${t('hold')}</p></section><details class="market-card"><summary>${t('policy')} · ${p.feeBps / 100}%</summary><p class="footnote">${t('locked')}</p><form data-kind="fee-policy"><input name="version" type="hidden" value="${p.version}"><label class="field"><span>${t('percent')}</span><input name="feePercent" type="number" step="0.01" min="1" max="30" required value="${p.feeBps / 100}"></label><label class="field"><span>${t('vatStatus')}</span><select name="vatStatus">${['unknown', 'registered', 'unregistered'].map((s) => `<option value="${s}" ${s === p.vatStatus ? 'selected' : ''}>${t(s)}</option>`).join('')}</select></label><label class="field"><span>${t('taxId')}</span><input name="companyTaxId" inputmode="numeric" pattern="[0-9]{13}" maxlength="13" value="${esc(p.companyTaxId)}" autocomplete="off"></label><label class="field"><span>${t('reference')}</span><input name="registrationRef" maxlength="200" value="${esc(p.registrationRef)}"></label><label class="field"><span>${t('note')}</span><textarea name="note" required minlength="10" maxlength="1000"></textarea></label><button class="primary">${t('save')}</button></form></details>`;
  }
  window.WinwinAdminFees = { render };
})();
