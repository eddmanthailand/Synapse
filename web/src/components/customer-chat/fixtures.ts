// Fictional data only. Never use these records for actual customers or messaging.
export type Channel = "web" | "line";
export type ChatMessage = {
  id: string;
  channel: Channel;
  from: "customer" | "ai" | "owner" | "system";
  text: string;
  time: string;
};
export type DemoCustomer = {
  id: string;
  name: string;
  initials: string;
  company: string;
  channels: Channel[];
  lastChannel: Channel;
  verified: boolean;
  unread: number;
  waiting: boolean;
  last: string;
  time: string;
  contact: string;
  tags: string[];
  summary: string;
  needs: string;
  next: string;
  messages: ChatMessage[];
};
export const demoCustomers: DemoCustomer[] = [
  {
    id: "demo-01",
    name: "คุณแพรว",
    initials: "พ",
    company: "แบรนด์ Bloom Studio",
    channels: ["web", "line"],
    lastChannel: "line",
    verified: true,
    unread: 2,
    waiting: true,
    last: "ขอราคากระเป๋า 200 ใบค่ะ",
    time: "10:42",
    contact: "LINE OA · ยืนยันการเชื่อมแล้ว",
    tags: ["ขอราคา", "ลูกค้าใหม่"],
    summary: "เริ่มคุยกับ AI Admin บนเว็บไซต์ แล้วส่งรายละเอียดต่อเข้า LINE OA",
    needs: "Tote Bag · แคนวาส 12 oz · สีครีม · 200 ใบ · สกรีนโลโก้ 1 สี",
    next: "รอแอดมินประเมินราคาและยืนยันวันส่ง",
    messages: [
      {
        id: "m1",
        channel: "web",
        from: "customer",
        text: "อยากสั่งกระเป๋าผ้าสำหรับงานอีเวนต์ 200 ใบค่ะ",
        time: "10:26",
      },
      {
        id: "m2",
        channel: "web",
        from: "ai",
        text: "สนใจทรง Tote Bag ไหมคะ เลือกผ้าแคนวาส 12 oz และสีครีมได้ค่ะ",
        time: "10:27",
      },
      {
        id: "m3",
        channel: "web",
        from: "customer",
        text: "ใช่ค่ะ ขอสีครีม พิมพ์โลโก้ 1 สีด้วยค่ะ",
        time: "10:31",
      },
      {
        id: "m4",
        channel: "line",
        from: "system",
        text: "ลูกค้าส่งสรุปความต้องการจากเว็บไซต์ผ่าน LINE OA · เชื่อมโปรไฟล์แล้ว",
        time: "10:40",
      },
      {
        id: "m5",
        channel: "line",
        from: "customer",
        text: "ขอราคากระเป๋า Tote Bag แคนวาส 12 oz สีครีม 200 ใบ สกรีนโลโก้ 1 สีค่ะ",
        time: "10:42",
      },
    ],
  },
  {
    id: "demo-02",
    name: "คุณนัท",
    initials: "น",
    company: "Nara Event",
    channels: ["line"],
    lastChannel: "line",
    verified: true,
    unread: 1,
    waiting: false,
    last: "มีขนาด L ไหมครับ",
    time: "10:18",
    contact: "LINE OA",
    tags: ["สอบถามสินค้า"],
    summary: "สนใจกระเป๋าขนาด L สำหรับงานอีเวนต์",
    needs: "กระเป๋าผ้าทรงแบน ขนาด L",
    next: "สอบถามจำนวนและวันใช้งาน",
    messages: [
      {
        id: "n1",
        channel: "line",
        from: "customer",
        text: "มีขนาด L ไหมครับ",
        time: "10:18",
      },
      {
        id: "n2",
        channel: "line",
        from: "ai",
        text: "มีขนาด L ให้เลือกค่ะ สนใจประมาณกี่ใบคะ",
        time: "10:19",
      },
    ],
  },
  {
    id: "demo-03",
    name: "ผู้เยี่ยมชม #1042",
    initials: "?",
    company: "ยังไม่ระบุตัวตน",
    channels: ["web"],
    lastChannel: "web",
    verified: false,
    unread: 1,
    waiting: true,
    last: "ขอคุยกับแอดมิน",
    time: "09:56",
    contact: "Web Chat · ผู้เยี่ยมชม",
    tags: ["รอแอดมิน"],
    summary: "ลูกค้าขอคุยกับแอดมินบนเว็บไซต์ ยังไม่ยืนยันตัวตน",
    needs: "ซองผ้ามีซิปสำหรับของพรีเมียม",
    next: "ขอข้อมูลติดต่อเมื่อพร้อม",
    messages: [
      {
        id: "v1",
        channel: "web",
        from: "customer",
        text: "อยากได้ซองผ้าซิปสำหรับแจกค่ะ",
        time: "09:54",
      },
      {
        id: "v2",
        channel: "web",
        from: "system",
        text: "ลูกค้าขอคุยกับแอดมิน",
        time: "09:56",
      },
    ],
  },
  {
    id: "demo-04",
    name: "คุณเมย์",
    initials: "ม",
    company: "Mali Market",
    channels: ["web"],
    lastChannel: "web",
    verified: false,
    unread: 0,
    waiting: false,
    last: "ขอบคุณค่ะ เดี๋ยวแจ้งจำนวนอีกที",
    time: "เมื่อวาน",
    contact: "Web Chat",
    tags: ["ติดตาม"],
    summary: "สอบถามผ้าและตัวเลือกสีแล้ว",
    needs: "กระเป๋าผ้าทรงแบน",
    next: "รอแจ้งจำนวน",
    messages: [
      {
        id: "y1",
        channel: "web",
        from: "customer",
        text: "ขอบคุณค่ะ เดี๋ยวแจ้งจำนวนอีกที",
        time: "เมื่อวาน",
      },
    ],
  },
  {
    id: "demo-05",
    name: "คุณต้น",
    initials: "ต",
    company: "The Good Store",
    channels: [],
    lastChannel: "web",
    verified: false,
    unread: 0,
    waiting: false,
    last: "เพิ่มข้อมูลลูกค้าโดย Owner",
    time: "เมื่อวาน",
    contact: "บันทึกโดย Owner",
    tags: ["ลูกค้าเดิม"],
    summary: "ลูกค้าในทะเบียน ยังไม่มีประวัติ Chat",
    needs: "ยังไม่ระบุ",
    next: "ยังไม่ระบุ",
    messages: [],
  },
];
export const channelLabel = (channel: Channel) =>
  channel === "line" ? "LINE OA" : "Web Chat";
