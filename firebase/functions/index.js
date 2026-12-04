import crypto from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { defineSecret } from 'firebase-functions/params';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onDocumentCreated, onDocumentUpdated } from 'firebase-functions/v2/firestore';

initializeApp();
const db = getFirestore();
const telegramKey = defineSecret('TELEGRAM_CONFIG_KEY');
const CONFIG = 'private/telegram';

function requireAdmin(request) {
  if (!request.auth?.token?.admin) throw new HttpsError('permission-denied', 'Administrator access is required.');
}
function key() { return crypto.createHash('sha256').update(telegramKey.value()).digest(); }
function seal(text) { const iv=crypto.randomBytes(12), cipher=crypto.createCipheriv('aes-256-gcm', key(), iv); const ciphertext=Buffer.concat([cipher.update(text,'utf8'),cipher.final()]); return {iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),ciphertext:ciphertext.toString('base64')}; }
function unseal(value) { const decipher=crypto.createDecipheriv('aes-256-gcm',key(),Buffer.from(value.iv,'base64')); decipher.setAuthTag(Buffer.from(value.tag,'base64')); return Buffer.concat([decipher.update(Buffer.from(value.ciphertext,'base64')),decipher.final()]).toString('utf8'); }
async function getTelegram() { const snap=await db.doc(CONFIG).get(); if (!snap.exists || !snap.data().enabled) return null; const data=snap.data(); return { token:unseal(data.token), chatId:data.chatId, settings:data.settings||{} }; }
async function telegram(text, eventId, setting) {
  const config=await getTelegram(); if (!config) return;
  if (setting && config.settings[setting] === false) return;
  const delivery=db.doc(`telegramDeliveries/${eventId}`);
  try { await delivery.create({status:'processing',createdAt:FieldValue.serverTimestamp()}); } catch { return; }
  try { const response=await fetch(`https://api.telegram.org/bot${config.token}/sendMessage`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({chat_id:config.chatId,text,disable_web_page_preview:true})}); if(!response.ok) throw new Error(`Telegram HTTP ${response.status}`); await delivery.update({status:'sent',sentAt:FieldValue.serverTimestamp()}); }
  catch(error) { await delivery.update({status:'failed',error:String(error.message||error),failedAt:FieldValue.serverTimestamp()}); throw error; }
}
export const configureTelegram = onCall({secrets:[telegramKey]}, async request => { requireAdmin(request); const {botToken,chatId,enabled=true,settings={}}=request.data||{}; if(typeof botToken!=='string'||!/^\d+:[A-Za-z0-9_-]{20,}$/.test(botToken)) throw new HttpsError('invalid-argument','A valid bot token is required.'); if(typeof chatId!=='string'||!chatId.trim()) throw new HttpsError('invalid-argument','A chat ID is required.'); await db.doc(CONFIG).set({token:seal(botToken),chatId:chatId.trim(),enabled:!!enabled,settings,updatedAt:FieldValue.serverTimestamp(),updatedBy:request.auth.uid},{merge:true}); return {ok:true}; });
export const testTelegram = onCall({secrets:[telegramKey]}, async request => { requireAdmin(request); await telegram('✅ Sheba Point Telegram connection test succeeded.',`test-${Date.now()}`); return {ok:true}; });
export const notifyNewRequest = onDocumentCreated({document:'serviceRequests/{requestId}',secrets:[telegramKey]}, async event => { const data=event.data.data(); await telegram(`🆕 New service request\nID: ${event.params.requestId}\nService: ${data.title||data.type||'Unknown'}\nPhone: ${data.phone||'Not provided'}\nStatus: ${data.status||'Pending'}`,event.id,'newRequest'); });
export const notifyRequestChange = onDocumentUpdated({document:'serviceRequests/{requestId}',secrets:[telegramKey]}, async event => { const before=event.data.before.data(), after=event.data.after.data(); if(before.status===after.status) return; await telegram(`🔄 Request status updated\nID: ${event.params.requestId}\n${before.status||'Unknown'} → ${after.status||'Unknown'}`,event.id,'statusChange'); });
export const notifyNewUser = onDocumentCreated({document:'users/{uid}',secrets:[telegramKey]}, async event => { const user=event.data.data(); await telegram(`👤 New customer login\nPhone: ${user.phoneNumber||'Not available'}\nUID: ${event.params.uid}`,event.id,'newUser'); });
export const notifyAuditEvent = onDocumentCreated({document:'auditLogs/{eventId}',secrets:[telegramKey]}, async event => { const data=event.data.data(); await telegram(`⚙️ Admin activity\n${data.action||'Activity'}\n${data.summary||''}`,event.id,'audit'); });
export const notifyNewOrder = onDocumentCreated({document:'orders/{orderId}',secrets:[telegramKey]}, async event => { const order=event.data.data(); await telegram(`🛒 New order\nID: ${event.params.orderId}\nCustomer: ${order.phone||order.customerPhone||'Not provided'}\nTotal: ${order.total||order.amount||'Not provided'}\nStatus: ${order.status||'Pending'}`,event.id,'commerce'); });
export const notifyOrderChange = onDocumentUpdated({document:'orders/{orderId}',secrets:[telegramKey]}, async event => { const before=event.data.before.data(), after=event.data.after.data(); if(before.status===after.status) return; const cancelled=String(after.status||'').toLowerCase()==='cancelled'; await telegram(`${cancelled?'❌ Order cancelled':'🔄 Order updated'}\nID: ${event.params.orderId}\n${before.status||'Unknown'} → ${after.status||'Unknown'}`,event.id,'commerce'); });
export const notifyPayment = onDocumentCreated({document:'payments/{paymentId}',secrets:[telegramKey]}, async event => { const payment=event.data.data(); await telegram(`💳 Payment recorded\nID: ${event.params.paymentId}\nOrder: ${payment.orderId||'Not provided'}\nAmount: ${payment.amount||'Not provided'}\nStatus: ${payment.status||'Pending'}`,event.id,'commerce'); });
export const notifyProductChange = onDocumentUpdated({document:'products/{productId}',secrets:[telegramKey]}, async event => { const product=event.data.after.data(); await telegram(`📦 Product changed\nID: ${event.params.productId}\nName: ${product.name||'Unnamed product'}`,event.id,'commerce'); });
export const notifyInventoryChange = onDocumentUpdated({document:'inventory/{inventoryId}',secrets:[telegramKey]}, async event => { const before=event.data.before.data(), after=event.data.after.data(); if(before.quantity===after.quantity && before.stock===after.stock) return; await telegram(`📊 Inventory changed\nID: ${event.params.inventoryId}\n${before.quantity??before.stock??'Unknown'} → ${after.quantity??after.stock??'Unknown'}`,event.id,'commerce'); });
