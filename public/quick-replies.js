(() => {
  const copy = {
    more: ['ข้อความเพิ่มเติม', 'More messages', '更多常用语'],
    title: ['ข้อความด่วน', 'Quick replies', '快捷回复'],
    help: [
      'แตะเพื่อเติมในช่องพิมพ์ ตรวจหรือแก้ก่อนกดส่ง',
      'Tap to add to your draft. Review or edit before sending.',
      '点击加入草稿，检查或编辑后再发送。',
    ],
    client: ['สำหรับผู้จ้าง', 'For customers', '客户常用'],
    worker: ['สำหรับผู้รับงาน', 'For partners', '接单者常用'],
    added: ['เติมข้อความแล้ว · ยังไม่ได้ส่ง', 'Added to draft · not sent', '已加入草稿 · 尚未发送'],
    full: [
      'ข้อความยาวเกินกำหนด กรุณาย่อร่างเดิมก่อนเพิ่ม',
      'Draft is too long. Shorten it before adding a reply.',
      '草稿过长，请缩短后再添加。',
    ],
    closed: [
      'งานปิดแล้ว อ่านประวัติแชตเดิมได้',
      'Job closed. Chat history remains readable.',
      '工作已结束，仍可查看聊天记录。',
    ],
  };
  const templates = {
    clientAsk: {
      icon: '📝',
      label: ['สอบถามก่อนจ้าง', 'Ask before booking', '预约前咨询'],
      text: [
        'สนใจบริการต่อคิว อยากสอบถามวันเวลา สถานที่ และขอบเขตงานก่อนส่งคำขอจ้าง',
        'I’m interested in the queue service. Could we discuss the schedule, venue and scope before booking?',
        '我对代排服务感兴趣，想在预约前咨询时间、地点和工作范围。',
      ],
    },
    workerAsk: {
      icon: '📝',
      label: ['ขอรายละเอียดงาน', 'Ask for details', '询问工作详情'],
      text: [
        'รบกวนแจ้งชื่องาน สถานที่ วันเวลา และรายละเอียดการส่งต่อคิว เพื่อประเมินว่าสามารถรับงานได้หรือไม่',
        'Please share the event, venue, schedule and handover details so I can check whether I can take the job.',
        '请提供活动名称、地点、时间及排位交接详情，以便确认是否能接单。',
      ],
    },
    hello: {
      icon: '👋',
      label: ['ทักทาย', 'Say hello', '打招呼'],
      text: [
        'สวัสดี คุยรายละเอียดและจุดนัดพบในแชตงานนี้ได้เลย',
        'Hello! Let’s confirm the details and meeting point in this booking chat.',
        '你好！我们在此预约聊天中确认详情和集合地点吧。',
      ],
    },
    meeting: {
      icon: '📍',
      label: ['ยืนยันจุดนัดพบ', 'Meeting point', '确认集合点'],
      text: [
        'ขอยืนยันจุดนัดพบและทางเข้าที่จะส่งต่อคิวอีกครั้ง เพื่อให้หาเจอง่าย',
        'Could we confirm the meeting point and entrance for handing over the queue?',
        '请再次确认排位交接的集合地点和入口，方便找到彼此。',
      ],
    },
    thanks: {
      icon: '🙏',
      label: ['ขอบคุณ', 'Thank you', '谢谢'],
      text: [
        'ขอบคุณที่อัปเดตข้อมูล หากมีอะไรเปลี่ยนแปลงแจ้งในแชตนี้ได้เลย',
        'Thanks for the update. Please let me know here if anything changes.',
        '谢谢更新，如有变化请在此聊天中告知。',
      ],
    },
    clientPlan: {
      icon: '📝',
      label: ['ยืนยันรายละเอียด', 'Confirm details', '确认详情'],
      text: [
        'ขอให้ต่อคิวตามวันเวลาและรายละเอียดที่ตกลงไว้ หากมีข้อจำกัดของสถานที่ รบกวนแจ้งก่อนเริ่มงาน',
        'Please follow the agreed schedule and details. Let me know about any venue restrictions before starting.',
        '请按约定时间与详情排队，如场地有限制，请在开始前告知。',
      ],
    },
    clientUpdate: {
      icon: '⏱️',
      label: ['ขออัปเดตคิว', 'Ask for an update', '询问排队进度'],
      text: [
        'ตอนนี้ได้คิวที่เท่าไรแล้ว เหลือรอประมาณกี่นาที',
        'Could you share the current queue position and estimated wait? A photo update would help if convenient.',
        '请告知当前排队位置和预计等待时间，方便的话请附上现场照片。',
      ],
    },
    clientTravel: {
      icon: '🚶',
      label: ['กำลังไปหา', 'On my way', '正在赶来'],
      text: [
        'กำลังเดินทางไปจุดนัดพบ หากจุดส่งต่อคิวเปลี่ยน รบกวนแจ้งในแชตนี้',
        'I’m on my way to the meeting point. Please tell me here if the handover location changes.',
        '我正在前往集合地点，如交接位置有变，请在此告知。',
      ],
    },
    clientArrive: {
      icon: '🙋',
      label: ['ถึงจุดนัดพบ', 'At the meeting point', '已到集合点'],
      text: [
        'มาถึงจุดนัดพบแล้ว รบกวนบอกจุดสังเกตเพื่อให้หาเจอกันง่ายขึ้น',
        'I’m at the meeting point. Could you share a landmark so we can find each other?',
        '我已到达集合地点，请告知明显标志，方便找到彼此。',
      ],
    },
    clientLate: {
      icon: '🕒',
      label: ['อาจไปถึงช้า', 'Running late', '可能迟到'],
      text: [
        'อาจไปถึงช้ากว่าที่นัดไว้ รบกวนแจ้งว่าสามารถรอได้หรือไม่ ก่อนตกลงเปลี่ยนเวลา',
        'I may arrive later than agreed. Please let me know whether you can wait before we agree to a time change.',
        '我可能比约定时间晚到，请先告知是否能等候，再一起确认调整时间。',
      ],
    },
    clientHandover: {
      icon: '✅',
      label: ['ตรวจรับช่วงคิว', 'Check handover', '检查交接'],
      text: [
        'ขอบคุณที่ส่งต่อคิว จะตรวจสอบรายละเอียดและกดยืนยันจบงานในแอปเมื่อเรียบร้อย',
        'Thanks for handing over the queue. I’ll check everything and confirm completion in the app when ready.',
        '感谢交接排位，我会核对详情，确认无误后在应用中完成订单。',
      ],
    },
    workerPlan: {
      icon: '📝',
      label: ['รับทราบรายละเอียด', 'Details noted', '已了解详情'],
      text: [
        'รับทราบรายละเอียดงานแล้ว ก่อนเริ่มต่อคิวจะอัปเดตให้ทราบในแชตนี้',
        'I’ve noted the job details and will update you here before I start queuing.',
        '已了解工作详情，开始排队前会在此更新。',
      ],
    },
    workerTravel: {
      icon: '🚶',
      label: ['กำลังเดินทาง', 'On my way', '正在前往'],
      text: [
        'กำลังเดินทางไปหน้างาน เมื่อถึงแล้วจะอัปเดตให้ทราบ',
        'I’m travelling to the venue and will update you when I arrive.',
        '我正在前往现场，到达后会更新。',
      ],
    },
    workerQueue: {
      icon: '🎟️',
      label: ['อัปเดตการรอคิว', 'Queue update', '排队更新'],
      text: [
        'กำลังต่อคิวอยู่ ขอเวลาตรวจสอบลำดับคิวและจะอัปเดตความคืบหน้าอีกครั้ง',
        'I’m queuing now. I’ll check the queue position and share another update.',
        '正在排队，我会确认排队位置并继续更新进度。',
      ],
    },
    workerNear: {
      icon: '🔔',
      label: ['ใกล้ถึงคิวแล้ว', 'Queue nearly ready', '即将轮到'],
      text: [
        'ใกล้ถึงคิวแล้ว กรุณาเตรียมมาที่จุดนัดพบ หากยังมาไม่ทันรบกวนแจ้งในแชตนี้',
        'The queue is nearly ready. Please head to the meeting point and tell me here if you may not make it in time.',
        '即将轮到，请准备前往集合地点，如可能赶不上，请在此告知。',
      ],
    },
    workerHandover: {
      icon: '🤝',
      label: ['นัดส่งต่อคิว', 'Arrange handover', '安排交接'],
      text: [
        'ขอยืนยันจุดนัดพบก่อนส่งต่อคิว เมื่อพบกันแล้วค่อยใช้รหัสส่งต่อคิวในแอป',
        'Let’s confirm the meeting point before handover. Use the in-app handover code only once we meet.',
        '请先确认交接集合地点，见面后再使用应用中的交接码。',
      ],
    },
    workerFinish: {
      icon: '✅',
      label: ['รอตรวจรับงาน', 'Ask for confirmation', '请确认交接'],
      text: [
        'ส่งต่อคิวแล้ว กรุณาตรวจสอบและกดยืนยันจบงานในแอปเมื่อเรียบร้อย',
        'The queue has been handed over. Please check and confirm completion in the app when ready.',
        '排位已交接，请核对无误后在应用中确认完成。',
      ],
    },
    issue: {
      icon: '⚠️',
      label: ['พบปัญหาหน้างาน', 'On-site issue', '现场遇到问题'],
      text: [
        'พบปัญหาหน้างาน ขอคุยรายละเอียดและแนบหลักฐานในงานนี้ก่อน หากตกลงกันไม่ได้จะติดต่อทีมช่วยเหลือ',
        'There is an on-site issue. Let’s discuss it and attach evidence here. If we cannot resolve it, I’ll contact support.',
        '现场遇到问题，我们先在此沟通并附上凭证，如无法解决，我会联系客服。',
      ],
    },
    disputed: {
      icon: '🛟',
      label: ['สรุปเรื่องให้ทีมช่วยเหลือ', 'Summarize the issue', '汇总问题'],
      text: [
        'ขอสรุปปัญหาและแนบหลักฐานในงานนี้ เพื่อให้ทีมช่วยเหลือตรวจสอบข้อเท็จจริง',
        'I’ll summarize the issue and attach evidence in this booking so support can review the facts.',
        '我会在此预约中汇总问题并附上凭证，供客服核实。',
      ],
    },
  };
  Object.assign(templates, {
    clientAvailability: {
      icon: '📅',
      label: ['วันเวลานี้ว่างไหม', 'Available then?', '这个时间有空吗？'],
      text: [
        'วันและเวลาที่ลงไว้ยังรับงานได้ไหม',
        'Are you still available for the listed date and time?',
        '公告中的日期和时间还可以接单吗？',
      ],
    },
    clientPrice: {
      icon: '💰',
      label: ['ราคานี้รวมอะไรบ้าง', 'What is included?', '价格包含什么？'],
      text: [
        'ราคานี้รวมค่ารอทั้งหมดแล้วใช่ไหม มีค่าใช้จ่ายอะไรเพิ่มอีกบ้าง',
        'Does this price cover all waiting time? Are there any extra costs?',
        '这个价格包含全部排队时间吗？还有哪些额外费用？',
      ],
    },
    clientAllowed: {
      icon: '🎫',
      label: ['ส่งต่อคิวได้ไหม', 'Can we hand over?', '可以交接排位吗？'],
      text: [
        'งานนี้ให้ต่อคิวแทนและส่งต่อคิวได้ใช่ไหม อยากเช็กกติกาก่อนจอง',
        'Does this event allow queue partners and handovers? I’d like to check before booking.',
        '这个活动允许代排和交接吗？我想预约前先确认规则。',
      ],
    },
    clientNotify: {
      icon: '🔔',
      label: ['ช่วยแจ้งก่อนถึงคิว', 'Warn me in advance', '快轮到前请提醒'],
      text: [
        'ใกล้ถึงคิวแล้วช่วยแจ้งล่วงหน้าหน่อย จะได้เดินทางไปทัน',
        'Please let me know before the queue is nearly ready so I can arrive in time.',
        '快轮到时请提前提醒，让我能及时赶到。',
      ],
    },
    clientPhoto: {
      icon: '📷',
      label: ['ขอรูปคิวล่าสุด', 'Latest queue photo', '最新排队照片'],
      text: [
        'ขอรูปคิวล่าสุดกับจุดที่ยืนอยู่หน่อยได้ไหม',
        'Could you send a recent queue photo and show where you’re standing?',
        '可以发张最新排队照片，并告诉我您站在哪里吗？',
      ],
    },
    clientWait: {
      icon: '⌛',
      label: ['เหลือประมาณกี่นาที', 'How much longer?', '还需等多久？'],
      text: [
        'คิดว่าอีกประมาณกี่นาทีจะถึงคิว ตอนนี้ควรออกเดินทางหรือยัง',
        'Roughly how many minutes until our turn? Should I leave now?',
        '大概还有几分钟轮到？我现在该出发了吗？',
      ],
    },
    clientLandmark: {
      icon: '🔎',
      label: ['หาจุดนัดไม่เจอ', 'Cannot find the spot', '找不到集合点'],
      text: [
        'มาถึงบริเวณงานแล้วแต่ยังหาจุดนัดไม่เจอ ขอรูปทางเข้าหรือจุดสังเกตหน่อย',
        'I’m near the venue but can’t find the meeting point. Could you send an entrance photo or a landmark?',
        '我已到场地附近但找不到集合点，可以发张入口照片或告知明显标志吗？',
      ],
    },
    clientOutfit: {
      icon: '👕',
      label: ['ใส่เสื้อสีอะไร', 'What are you wearing?', '您穿什么衣服？'],
      text: [
        'ตอนนี้ใส่เสื้อสีอะไร จะได้มองหาเจอง่ายขึ้น',
        'What colour top are you wearing so I can spot you?',
        '您现在穿什么颜色的上衣？方便我找到您。',
      ],
    },
    clientLocation: {
      icon: '📍',
      label: ['ขอตำแหน่งจุดนัด', 'Meeting location', '集合地点位置'],
      text: [
        'ถ้าสะดวก ช่วยแชร์ตำแหน่งจุดนัดพบผ่านระบบของแอปหน่อย',
        'If convenient, please share the meeting location through the app.',
        '方便的话，请通过应用分享集合地点。',
      ],
    },
    clientContinue: {
      icon: '⏳',
      label: ['ถ้าต้องรอเกินเวลา', 'If waiting runs over', '如果超时等候'],
      text: [
        'ถ้าคิวเกินเวลาที่ตกลง ช่วยแจ้งก่อนนะ ขอเช็กเวลาและค่าใช้จ่ายเพิ่มก่อนตัดสินใจ',
        'If the queue runs past our agreed time, please tell me first so I can review extra time and costs.',
        '如果排队超过约定时间，请先告知，我需要确认额外时间和费用再决定。',
      ],
    },
    workerArrival: {
      icon: '📍',
      label: ['ถึงหน้างานแล้ว', 'At the venue', '已到现场'],
      text: [
        'ถึงหน้างานแล้ว กำลังหาจุดต่อคิว เดี๋ยวส่งรูปอัปเดตให้',
        'I’m at the venue and finding the queue. I’ll send a photo update shortly.',
        '已到现场，正在找排队位置，稍后发送照片更新。',
      ],
    },
    workerDelay: {
      icon: '🕒',
      label: ['แจ้งเดินทางล่าช้า', 'Travel delay', '行程延误'],
      text: [
        'ขออภัย กำลังไปช้ากว่าที่นัดไว้ เดี๋ยวจะแจ้งเวลาที่คาดว่าจะถึงในระบบให้อีกครั้ง',
        'Sorry, I’m running later than agreed. I’ll report my estimated arrival in the app.',
        '抱歉，我会比约定时间晚到，稍后将在应用中报告预计到达时间。',
      ],
    },
    workerPhoto: {
      icon: '📷',
      label: ['จะส่งรูปคิวให้', 'Sending a queue photo', '将发送排队照片'],
      text: [
        'กำลังเช็กคิวล่าสุด เดี๋ยวส่งรูปกับเวลารอโดยประมาณให้',
        'I’m checking the current queue and will send a photo with the estimated wait.',
        '正在确认最新排队情况，稍后发送照片及预计等待时间。',
      ],
    },
    workerGate: {
      icon: '🚪',
      label: ['ย้ายจุดต่อคิว', 'Queue moved', '排队地点已变更'],
      text: [
        'เจ้าหน้าที่ให้ย้ายจุดต่อคิว เดี๋ยวส่งรูปจุดใหม่ให้ รบกวนรออัปเดตก่อนเดินมา',
        'Staff have moved the queue. I’ll send the new location; please wait for the update before heading over.',
        '工作人员调整了排队位置，我会发送新位置，请等更新后再过来。',
      ],
    },
    workerRule: {
      icon: '⚠️',
      label: ['กติกาหน้างานเปลี่ยน', 'Venue rules changed', '现场规则变更'],
      text: [
        'กติกาหน้างานเปลี่ยนจากที่คุยกัน ขอเช็กกับเจ้าหน้าที่ก่อน แล้วจะแจ้งให้ตัดสินใจอีกครั้ง',
        'The venue rules differ from what we discussed. I’ll check with staff and update you before we decide.',
        '现场规则与之前沟通的不同，我先向工作人员确认，再请您决定。',
      ],
    },
    workerRain: {
      icon: '🌧️',
      label: ['ฝนตก / คิวชะลอ', 'Rain / queue delay', '下雨 / 排队延迟'],
      text: [
        'ตอนนี้ฝนตกและคิวเคลื่อนช้าลง จะอัปเดตอีกครั้งเมื่อมีความคืบหน้า',
        'It’s raining and the queue has slowed. I’ll update you when it moves again.',
        '现在下雨，队伍移动变慢，有进展会再更新。',
      ],
    },
    workerOvertime: {
      icon: '⌛',
      label: ['ใกล้ครบเวลาจ้าง', 'Booked time ending', '约定时间快结束'],
      text: [
        'ใกล้ครบเวลาที่ตกลงแล้วแต่ยังไม่ถึงคิว หากต้องการให้รอต่อ รบกวนยืนยันเวลาและราคาในปุ่มขอต่อเวลาก่อน',
        'Our agreed time is nearly over. If you want me to continue, please confirm the new end and price using Request extra time first.',
        '约定时间快结束但还没轮到。如需继续等候，请先通过申请续时确认新的结束时间和金额。',
      ],
    },
    workerClosing: {
      icon: '📣',
      label: ['ประกาศสำคัญหน้างาน', 'Venue announcement', '现场重要公告'],
      text: [
        'มีประกาศใหม่จากเจ้าหน้าที่ เดี๋ยวส่งรายละเอียดให้ ช่วยเช็กแชตสักครู่',
        'There’s a new announcement from staff. I’ll send the details; please check this chat shortly.',
        '工作人员有新公告，稍后发送详情，请留意此聊天。',
      ],
    },
    clientPeople: {
      icon: '🍽️',
      label: ['ยืนยันจำนวนคน', 'Confirm party size', '确认用餐人数'],
      text: [
        'ขอยืนยันจำนวนคนและชื่อรับคิวอีกครั้ง ถ้าร้านเรียกก่อนถึงช่วยแจ้งทันทีนะ',
        'Let’s confirm the party size and booking name. Please tell me immediately if the restaurant calls us early.',
        '请再次确认用餐人数和取号姓名，如果餐厅提前叫号请立即通知我。',
      ],
    },
    workerPeople: {
      icon: '🍽️',
      label: ['ขอชื่อและจำนวนคน', 'Name and party size', '姓名和用餐人数'],
      text: [
        'รบกวนแจ้งชื่อรับคิวกับจำนวนคนให้ครบ และบอกด้วยว่าต้องการโต๊ะเด็กหรือมีเงื่อนไขที่นั่งไหม',
        'Please confirm the queue name and party size, including any child seat or seating needs.',
        '请确认取号姓名和人数，以及儿童座椅或座位方面的需求。',
      ],
    },
    clientMenu: {
      icon: '🥡',
      label: ['ยืนยันรายการอาหาร', 'Confirm food order', '确认食品清单'],
      text: [
        'ขอยืนยันรายการ จำนวน และงบซื้ออาหารก่อน ถ้ารายการไหนหมดรบกวนถามก่อนเปลี่ยน',
        'Let’s confirm the items, quantities and food budget. Please ask before substituting anything sold out.',
        '请确认品项、数量及食品预算，如售罄请先询问再替换。',
      ],
    },
    workerMenu: {
      icon: '🥡',
      label: ['รายการหมด / ขอทางเลือก', 'Sold-out food options', '食品售罄 / 替代选择'],
      text: [
        'รายการที่ต้องการหมดแล้ว ต้องการเปลี่ยนเป็นอย่างอื่นไหม จะรอคำยืนยันก่อนซื้อ',
        'The requested item is sold out. Would you like an alternative? I’ll wait for confirmation before buying.',
        '所需品项已售罄，需要换其他的吗？确认前我不会购买。',
      ],
    },
    clientVariant: {
      icon: '🛍️',
      label: ['ยืนยันรุ่น / สี / ไซซ์', 'Confirm variant', '确认款式 / 颜色 / 尺码'],
      text: [
        'ขอยืนยันรุ่น สี ไซซ์ จำนวน และงบซื้อสินค้าอีกครั้ง ถ้าไม่มีตรงตามนี้อย่าเพิ่งซื้อ รบกวนถามก่อน',
        'Let’s confirm the model, colour, size, quantity and purchase budget. If unavailable, please ask before buying.',
        '请再次确认型号、颜色、尺码、数量和购买预算，如不符合请先询问，不要直接购买。',
      ],
    },
    workerStock: {
      icon: '📦',
      label: ['ของหมด / รุ่นไม่ตรง', 'Out of stock / variant', '缺货 / 款式不符'],
      text: [
        'รุ่นหรือสีที่ต้องการไม่มีแล้ว เดี๋ยวส่งตัวเลือกที่เหลือให้ดู จะรอคำยืนยันก่อนซื้อ',
        'The requested model or colour is unavailable. I’ll send the remaining options and wait for your confirmation.',
        '所需型号或颜色已无货，我会发送剩余选项并等待确认后购买。',
      ],
    },
    clientTicket: {
      icon: '🎫',
      label: ['ยืนยันรอบและจำนวนบัตร', 'Confirm ticket details', '确认场次与票数'],
      text: [
        'ขอยืนยันรอบ โซน จำนวนบัตร และงบก่อน ถ้าต้องแสดงบัตรประชาชนหรือเจ้าของสิทธิ์ต้องมาเอง รบกวนแจ้งก่อน',
        'Let’s confirm the session, zone, ticket quantity and budget. Tell me first if ID or the named holder must be present.',
        '请确认场次、区域、票数和预算。如需出示证件或本人到场，请先告知。',
      ],
    },
    workerTicket: {
      icon: '🪪',
      label: ['ต้องมาแสดงตัวเอง', 'Named holder required', '须本人到场'],
      text: [
        'เจ้าหน้าที่แจ้งว่าต้องให้เจ้าของสิทธิ์มาแสดงตัวเอง ไม่สามารถทำแทนขั้นตอนนี้ได้ รบกวนติดต่อในแชตเพื่อหาทางออก',
        'Staff require the named holder to appear in person, so I cannot complete this step for you. Please discuss the next step here.',
        '工作人员要求权益持有人亲自到场，此步骤无法代办，请在聊天中商量后续安排。',
      ],
    },
    clientZone: {
      icon: '🚪',
      label: ['ยืนยันประตู / โซน', 'Confirm gate / zone', '确认入口 / 区域'],
      text: [
        'ขอยืนยันประตูและโซนที่ต่อคิวอีกครั้ง จะได้ไม่ไปผิดทาง',
        'Could we confirm the queue entrance and zone so I don’t go to the wrong gate?',
        '请再次确认排队入口和区域，避免我走错入口。',
      ],
    },
    workerZone: {
      icon: '🎟️',
      label: ['เช็กประตูให้ตรงบัตร', 'Check ticket entrance', '核对票面入口'],
      text: [
        'รบกวนเช็กประตู โซน และรอบจากบัตรให้ตรงกันก่อน จะได้ต่อคิวถูกจุด',
        'Please check the gate, zone and session on your ticket so I queue in the right place.',
        '请核对票上的入口、区域和场次，以便我在正确位置排队。',
      ],
    },
  });
  const index = (lang) => ({ th: 0, en: 1, zh: 2 })[lang] ?? 0;
  function labels(lang = 'th') {
    const i = index(lang);
    return Object.fromEntries(Object.entries(copy).map(([k, v]) => [k, v[i]]));
  }
  function get(role, status, lang = 'th', category = '') {
    if (['completed', 'cancelled', 'done', 'canceled'].includes(status)) return [];
    const worker = role === 'worker',
      i = index(lang),
      phase =
        !status || ['planning', 'requested'].includes(status)
          ? 'planning'
          : ['near', 'handoff', 'waiting', 'disputed'].includes(status)
            ? status
            : 'accepted';
    const stage =
      phase === 'disputed'
        ? ['disputed']
        : worker
          ? {
              planning: ['workerAsk'],
              accepted: ['workerPlan', 'workerTravel'],
              waiting: ['workerQueue'],
              near: ['workerNear', 'workerHandover'],
              handoff: ['workerFinish'],
            }[phase]
          : {
              planning: ['clientAsk'],
              accepted: ['clientPlan'],
              waiting: ['clientUpdate'],
              near: ['clientTravel', 'clientArrive'],
              handoff: ['clientHandover'],
            }[phase];
    const extras =
      phase === 'disputed'
        ? []
        : worker
          ? {
              planning: [],
              accepted: ['workerArrival', 'workerDelay'],
              waiting: ['workerPhoto', 'workerOvertime', 'workerGate', 'workerRain'],
              near: ['workerClosing'],
              handoff: [],
            }[phase]
          : {
              planning: ['clientAvailability', 'clientPrice', 'clientAllowed'],
              accepted: ['clientNotify', 'clientLocation'],
              waiting: ['clientPhoto', 'clientWait', 'clientNotify', 'clientContinue'],
              near: ['clientLandmark', 'clientOutfit', 'clientLocation'],
              handoff: [],
            }[phase];
    const c = String(category),
      table = /restaurant|จองโต๊ะ|ร้านอาหาร/.test(c),
      food = /food|ซื้ออาหาร/.test(c),
      shopping = /limited|popup|ลิมิเต็ด|ป๊อปอัป/.test(c),
      ticket = /ticket|ซื้อบัตร/.test(c),
      entry = /concert|football|sports|fanmeet|exhibition|คอนเสิร์ต|ฟุตบอล|กีฬา|แฟนมีต|นิทรรศการ/.test(c);
    const specific =
      phase === 'disputed' || phase === 'handoff'
        ? []
        : table
          ? [worker ? 'workerPeople' : 'clientPeople']
          : food
            ? worker
              ? ['waiting', 'near'].includes(phase)
                ? ['workerMenu']
                : []
              : ['clientMenu']
            : shopping
              ? worker
                ? ['waiting', 'near'].includes(phase)
                  ? ['workerStock']
                  : []
                : ['clientVariant']
              : ticket
                ? worker
                  ? ['waiting', 'near'].includes(phase)
                    ? ['workerTicket']
                    : []
                  : ['clientTicket']
                : entry
                  ? [worker ? 'workerZone' : 'clientZone']
                  : [];
    return [
      ...new Set([
        ...stage,
        ...extras,
        ...specific,
        'meeting',
        ...(worker ? [] : ['clientLate']),
        ...(phase === 'disputed' ? [] : ['issue']),
        'thanks',
        'hello',
      ]),
    ].map((id) => ({
      id,
      icon: templates[id].icon,
      label: templates[id].label[i],
      text: templates[id].text[i],
    }));
  }
  function addToDraft(current, message, max = 2000) {
    const old = String(current || ''),
      text = String(message || '');
    if (old.split('\n').includes(text)) return { value: old, added: false };
    const value = old + (old ? '\n' : '') + text;
    if (value.length > max) return { value: old, added: false, error: 'QUICK_DRAFT_FULL' };
    return { value, added: true };
  }
  window.WinwinQuickReplies = { get, labels, addToDraft };
})();
