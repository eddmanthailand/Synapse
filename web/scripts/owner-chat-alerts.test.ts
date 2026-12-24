import test from "node:test";
import assert from "node:assert/strict";
import {chatAlertHref,newChatAlerts,chatChime,type ChatAlert} from "../src/lib/owner-chat-alerts";
import {ownerNavigationCommand} from "../src/lib/owner-capabilities";
const fixture:ChatAlert={id:"web:test",channel:"web",customerId:"11111111-1111-4111-8111-111111111111",customerName:"ชื่อ",at:"2026-12-23T00:00:00Z"};
test("only allow validated channel-specific customer room targets",()=>{
 assert.equal(chatAlertHref(fixture),"/admin/customer-chat-preview?channel=web&customer="+fixture.customerId);
 assert.equal(chatAlertHref({channel:"line",customerId:"U"+"a".repeat(32)}),"/admin/customer-chat-preview?customer=U"+"a".repeat(32));
 assert.equal(chatAlertHref({...fixture,customerId:"https://example.com"}),null);
});
test("new notification is not replayed for seen messages",()=>{
 assert.deepEqual(newChatAlerts([fixture],new Set([fixture.id])),[]);
 assert.deepEqual(newChatAlerts([fixture],new Set()),[fixture]);assert.deepEqual(newChatAlerts([{...fixture,customerId:"bad"}],new Set()),[]);
});
test("two short pairs and AI navigation",()=>{
 assert.equal(chatChime.length,4);assert(chatChime[3].at<1);assert(chatChime[2].at-chatChime[1].at>chatChime[1].at-chatChime[0].at);
 assert.equal(ownerNavigationCommand("เปิดแจ้งเตือนลูกค้า")?.path,"/admin/customer-chat-preview?alerts=1");
});
