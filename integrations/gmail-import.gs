/**
 * Runs inside the hr.team mailbox and sends new productivity reports to the app.
 * Setup: script.google.com > New project > paste this file.
 * Project Settings > Script properties: add APP_URL (https://your-app.vercel.app) and INBOUND_SECRET.
 * Triggers > Add trigger > importReports, time-driven, every 15 minutes.
 */
function importReports() {
  const props = PropertiesService.getScriptProperties();
  const seen = JSON.parse(props.getProperty('SEEN') || '[]');
  const failed = GmailApp.getUserLabelByName('productivity-failed') || GmailApp.createLabel('productivity-failed');
  const messages = GmailApp.search('subject:"Productivity Report" newer_than:3d', 0, 200)
    .flatMap((thread) => thread.getMessages())
    .filter((m) => /productivity report/i.test(m.getSubject()) && !seen.includes(m.getId()))
    .sort((a, b) => a.getDate() - b.getDate()); // oldest first, so corrections win
  try {
    for (const m of messages) {
      const res = UrlFetchApp.fetch(props.getProperty('APP_URL') + '/api/inbound', {
        method: 'post',
        contentType: 'application/json',
        headers: { Authorization: 'Bearer ' + props.getProperty('INBOUND_SECRET') },
        payload: JSON.stringify({ from: m.getFrom(), subject: m.getSubject(), text: m.getPlainBody() }),
        muteHttpExceptions: true,
      });
      const code = res.getResponseCode();
      if (code !== 200 && code !== 422) throw new Error('Import stopped: ' + code + ' ' + res.getContentText().slice(0, 200));
      if (code === 422) m.getThread().addLabel(failed); // unreadable, or unknown sender: add it by hand
      seen.push(m.getId());
    }
  } finally {
    props.setProperty('SEEN', JSON.stringify(seen.slice(-400)));
  }
}
