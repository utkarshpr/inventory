import React, { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import { dateText, Mark, themeStyle, deliveryDates, zonedNow, deliveryText, WEEKDAYS } from './restaurants'

/* Pick which restaurant you are managing. Each option shows that restaurant's logo + name. */
export function RestaurantSwitcher({ list, active, onPick }) {
  const [open, setOpen] = useState(false), ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    const esc = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', away); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc) }
  }, [open])
  return <div className="rs" ref={ref}>
    <button type="button" className="rs-btn" aria-haspopup="listbox" aria-expanded={open} aria-label={`Managing ${active.name}. Switch restaurant`} onClick={() => setOpen(o => !o)}>
      <Mark r={active} size={36} /><span className="rs-chev" aria-hidden="true">⌄</span>
    </button>
    {open && <ul className="rs-menu" role="listbox" aria-label="Restaurants">{list.map(r => <li key={r.slug}>
      <button type="button" role="option" aria-selected={r.id === active.id} className={r.id === active.id ? 'rs-opt on' : 'rs-opt'} onClick={() => { onPick(r.slug); setOpen(false) }}>
        <Mark r={r} size={34} />
        <span className="rs-end"><span className={r.is_open ? 'rs-state open' : 'rs-state closed'}>{r.is_open ? 'Open' : 'Closed'}</span></span>
      </button>
    </li>)}</ul>}
  </div>
}

/* The kill switch for the restaurant you are managing */
export function OpenToggle({ r, onToggle }) {
  return <button type="button" className={r.is_open ? 'open-toggle open' : 'open-toggle closed'} onClick={onToggle}
    aria-label={r.is_open ? `${r.name} is open. Close it` : `${r.name} is closed. Reopen it`}>
    <i className="ot-dot" aria-hidden="true" />
    <span className="ot-state">{r.is_open ? 'Open' : 'Closed'}</span>
    <span className="ot-action">{r.is_open ? 'Close' : 'Reopen'}</span>
  </button>
}

/* New customer orders for the restaurant you are managing (never the other one), in that restaurant's colours */
export function OrderAlerts({ alerts, restaurants, onDismiss, onView, onClear, onAccept, onReject }) {
  if (!alerts.length) return null
  return <div className="oa-stack" role="region" aria-label="New orders" aria-live="assertive">
    {alerts.slice(0, 3).map(a => {
      const r = restaurants.find(x => x.id === a.restaurantId)
      const o = a.order
      if (a.kind === 'verify') return <article key={a.key} className="oa-card oa-verify" style={themeStyle(r && r.slug)}>
        <header className="oa-head">
          {r ? <Mark r={r} size={30} /> : <span />}
          <span className="oa-new">Verify payment{r ? ` · ${r.name}` : ''}</span>
          <button type="button" className="oa-x" aria-label="Dismiss" onClick={() => onDismiss(a.key)}>×</button>
        </header>
        <div className="oa-ref"><b>{o.id}</b><span>₹{o.total}</span></div>
        <p className="oa-cust">{o.customer}</p>
        <p className="oa-txn">{o.paymentTxn ? <>Transaction ID <code>{o.paymentTxn}</code></> : 'No transaction ID sent'}</p>
        <p className="oa-pay">Check your UPI app for ₹{o.total}, then accept or reject.</p>
        <div className="oa-foot oa-verify-actions"><button type="button" className="oa-reject" onClick={() => onReject(a)}>Reject</button><button type="button" className="oa-view" onClick={() => onAccept(a)}>Accept payment</button></div>
      </article>
      return <article key={a.key} className="oa-card" style={themeStyle(r && r.slug)}>
        <header className="oa-head">
          {r ? <Mark r={r} size={30} /> : <span />}
          <span className="oa-new">{o.kind === 'bulk' ? 'New BIG TABLE order' : 'New order'}{r ? ` · ${r.name}` : ''}</span>
          <button type="button" className="oa-x" aria-label="Dismiss" onClick={() => onDismiss(a.key)}>×</button>
        </header>
        <div className="oa-ref"><b>{o.id}</b><span>{o.createdAt ? new Date(o.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span></div>
        <p className="oa-cust">{o.customer}</p>
        {o.deliveryDate && <p className="oa-deliver">Delivery: {deliveryText(o.deliveryDate, a.today)}</p>}
        <ul className="oa-items">{a.lines.map((l, i) => <li key={i}><span>{l.quantity} × {l.name}{l.options ? ` (${l.options})` : ''}</span>{l.price ? <span>₹{l.price * l.quantity}</span> : null}</li>)}</ul>
        {o.deliveryFeePending && <p className="oa-pay">Set the delivery charge for this order (Orders → Set delivery charge).</p>}
        {o.paymentStatus === 'pending' && <p className="oa-pay">UPI order: confirm the payment before cooking.</p>}
        {(o.payment || o.address) && <p className="oa-meta">{[o.payment, o.address].filter(Boolean).join(' · ')}</p>}
        <div className="oa-foot"><b className="oa-total">₹{o.total}</b><button type="button" className="oa-view" onClick={() => onView(a)}>View order</button></div>
      </article>
    })}
    {alerts.length > 3 && <button type="button" className="oa-more" onClick={onClear}>{alerts.length - 3} more. Dismiss all</button>}
  </div>
}

/* This restaurant's own delivery days and WhatsApp group. Changes only affect the selected restaurant. */
// "https://wa.me/919122132363", "+91 91221 32363" or "9122132363" all become 919122132363
const normHelp = (v) => { const t = String(v || '').trim(); if (!t) return ''; const m = t.match(/wa\.me\/\+?(\d+)/i); let d = (m ? m[1] : t.replace(/[\s\-()+]/g, '')); if (!/^\d+$/.test(d)) return ''; if (d.length === 10) d = '91' + d; return /^\d{10,15}$/.test(d) ? d : '' }
function DatePicker({ today, picked, onChange }) {
  const [month, setMonth] = useState(() => today.slice(0, 7))
  const [y, m] = month.split('-').map(Number)
  const step = (n) => setMonth(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7))
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7          // weeks start on Monday
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const title = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  return <div className="rset-cal" role="group" aria-label="Delivery dates">
    <div className="rset-cal-head"><button type="button" aria-label="Previous month" disabled={month <= today.slice(0, 7)} onClick={() => step(-1)}>‹</button><b aria-live="polite">{title}</b><button type="button" aria-label="Next month" onClick={() => step(1)}>›</button></div>
    <div className="rset-cal-grid">
      {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(d => <span key={d} aria-hidden="true">{d}</span>)}
      {Array.from({ length: lead }, (_, i) => <i key={`gap${i}`} />)}
      {Array.from({ length }, (_, i) => { const iso = `${month}-${String(i + 1).padStart(2, '0')}`, on = picked.includes(iso)
        return <button type="button" key={iso} disabled={iso < today} aria-pressed={on} aria-label={dateText(iso)} className={on ? 'on' : iso === today ? 'today' : ''} onClick={() => onChange(on ? picked.filter(d => d !== iso) : [...picked, iso])}>{i + 1}</button> })}
    </div>
    <div className="rset-cal-foot"><small>{picked.length} date{picked.length === 1 ? '' : 's'} picked</small>{picked.length > 0 && <button type="button" className="text-btn" onClick={() => onChange([])}>Clear all</button>}</div>
  </div>
}
export function Fold({ title, hint, open, children }) {
  return <details className="set-fold" open={open}><summary><span><b>{title}</b>{hint && <small>{hint}</small>}</span></summary><div className="set-fold-body">{children}</div></details>
}
export function RestaurantSettings({ r, secrets, onSave }) {
  const todayIso = zonedNow(r.timezone || 'Asia/Kolkata').date
  const init = () => ({ chargeMode: r.charge_mode || 'fixed', fee: String(r.delivery_fee == null ? 0 : r.delivery_fee), freeAbove: r.free_delivery_above == null ? '' : String(r.free_delivery_above), prep: r.prep_minutes == null ? '' : String(r.prep_minutes), unpaidCancel: r.unpaid_cancel_minutes == null ? '' : String(r.unpaid_cancel_minutes), mode: r.delivery_mode || 'daily', weekdays: r.delivery_weekdays || [], days: (r.delivery_days || []).filter(d => d >= todayIso), anchor: r.delivery_anchor || todayIso, ahead: r.advance_days == null ? 6 : r.advance_days, sameDay: r.allow_same_day !== false, cutoff: (r.order_cutoff || '').slice(0, 5), whatsapp: r.whatsapp_url || '', review: r.review_url || '', help: r.help_whatsapp || '', upi: r.upi_id || '', upiPersonal: Boolean(r.upi_personal), lowStock: r.low_stock_alerts !== false, minOrder: String(r.min_order_value == null ? 0 : r.min_order_value), topic: (secrets && secrets.alert_topic) || '' })
  const [f, setF] = useState(init)
  useEffect(() => { setF(init()) }, [r.id, secrets && secrets.alert_topic])
  const set = (patch) => setF(cur => ({ ...cur, ...patch }))
  const [testMsg, setTestMsg] = useState('')
  const topicOk = !f.topic.trim() || /^[A-Za-z0-9_-]{8,64}$/.test(f.topic.trim())
  const minOk = f.minOrder === '' || Number(f.minOrder) >= 0
  const feeOk = f.fee === '' || Number(f.fee) >= 0
  const freeOk = f.freeAbove === '' || Number(f.freeAbove) > 0
  const prepOk = f.prep === '' || (Number(f.prep) >= 5 && Number(f.prep) <= 480)
  const cancelOk = f.unpaidCancel === '' || (Number(f.unpaidCancel) >= 5 && Number(f.unpaidCancel) <= 1440)
  const upiOk = !f.upi.trim() || /^[A-Za-z0-9._-]{2,64}@[A-Za-z]{2,32}$/.test(f.upi.trim())
  const makeTopic = () => { const bytes = crypto.getRandomValues(new Uint8Array(10)); set({ topic: `${(r.order_prefix || 'kitchen').toLowerCase()}-${Array.from(bytes, b => (b % 36).toString(36)).join('')}` }); setTestMsg('') }
  const sendTest = async () => {
    setTestMsg('Sending…')
    try {
      const res = await fetch('https://ntfy.sh/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic: f.topic.trim(), title: `${r.name}: test alert`, message: 'If you can read this, phone alerts are working.', priority: 4, tags: ['white_check_mark'] }) })
      setTestMsg(res.ok ? 'Test sent. Check your phone.' : 'The alert service did not accept that. Check the topic.')
    } catch { setTestMsg('Could not reach the alert service. Check your internet connection.') }
  }
  const effective = { ...r, delivery_mode: f.mode, delivery_weekdays: f.weekdays, delivery_days: f.days, delivery_anchor: f.mode === 'alternate' ? f.anchor : null, advance_days: Number(f.ahead), allow_same_day: f.sameDay, order_cutoff: f.cutoff || null }
  const preview = deliveryDates(effective)
  const helpOkF = !f.help.trim() || Boolean(normHelp(f.help))
  const reviewOkF = !f.review.trim() || /^https:\/\/(g\.page|www\.google\.com|google\.com|maps\.app\.goo\.gl|goo\.gl|search\.google\.com)\//.test(f.review.trim())
  const waOk = !f.whatsapp.trim() || /^https:\/\/chat\.whatsapp\.com\//.test(f.whatsapp.trim())
  const customEmpty = f.mode === 'custom' && !f.weekdays.length
  const datesEmpty = f.mode === 'dates' && !f.days.some(d => d >= todayIso)
  const toggleDay = (d) => set({ weekdays: f.weekdays.includes(d) ? f.weekdays.filter(x => x !== d) : [...f.weekdays, d] })
  const aheadOptions = [...new Set([1, 2, 3, 5, 7, 10, 14, 21, 30, Number(f.ahead)])].sort((a, b) => a - b)
  const submit = (e) => {
    e.preventDefault()
    if (customEmpty || datesEmpty || !waOk || !reviewOkF || !helpOkF || !topicOk || !minOk || !upiOk || !feeOk || !freeOk || !prepOk || !cancelOk) return
    onSave({ charge_mode: f.chargeMode, delivery_fee: Number(f.fee || 0), free_delivery_above: f.freeAbove === '' ? null : Number(f.freeAbove), prep_minutes: f.prep === '' ? null : Number(f.prep), unpaid_cancel_minutes: f.unpaidCancel === '' ? null : Number(f.unpaidCancel), delivery_mode: f.mode, delivery_weekdays: f.mode === 'custom' ? f.weekdays : [], delivery_anchor: f.mode === 'alternate' ? f.anchor : null, ...(f.mode === 'dates' ? { delivery_days: [...f.days].sort() } : {}), advance_days: Number(f.ahead), allow_same_day: f.sameDay, order_cutoff: f.cutoff || null, whatsapp_url: f.whatsapp.trim() || null, review_url: f.review.trim() || null, help_whatsapp: normHelp(f.help) || null, upi_id: f.upi.trim() || null, upi_personal: f.upiPersonal, low_stock_alerts: f.lowStock, min_order_value: Number(f.minOrder || 0) }, { alert_topic: f.topic.trim() || null })
  }
  const blocked = [(customEmpty || datesEmpty) && 'Delivery days', (!minOk || !feeOk || !freeOk || !prepOk || !cancelOk) && 'Charges and order rules', !upiOk && 'UPI payments', !topicOk && 'Alerts', (!waOk || !reviewOkF || !helpOkF) && 'Customer links'].filter(Boolean)
  return <form className="rset" onSubmit={submit} onInvalidCapture={e => { const d = e.target.closest('details'); if (d) d.open = true }}>
    <h2 className="set-title">{r.name}</h2>
    <Fold title="Delivery days" hint="Which days customers can order for">
    <div className="rset-body">
      <div className="rset-modes" role="radiogroup" aria-label="Delivery schedule">
        {[['daily', 'Every day'], ['alternate', 'Alternate days'], ['custom', 'Weekdays'], ['dates', 'Pick dates']].map(([v, label]) => <label key={v} className={f.mode === v ? 'rset-mode on' : 'rset-mode'}><input type="radio" name="delivery-mode" checked={f.mode === v} onChange={() => set({ mode: v })} />{label}</label>)}
      </div>
      {f.mode === 'alternate' && <label className="rset-field">First delivery day
        <input type="date" required value={f.anchor} onChange={e => set({ anchor: e.target.value })} />
        <small>Delivers on this day, then every 2nd day after it.</small></label>}
      {f.mode === 'custom' && <div className="rset-days" role="group" aria-label="Delivery weekdays">
        {[1, 2, 3, 4, 5, 6, 0].map(d => <button type="button" key={d} aria-pressed={f.weekdays.includes(d)} className={f.weekdays.includes(d) ? 'rset-day on' : 'rset-day'} onClick={() => toggleDay(d)}>{WEEKDAYS[d]}</button>)}
      </div>}
      {customEmpty && <p className="rset-warn" role="alert">Choose at least one delivery day.</p>}
      {f.mode === 'dates' && <DatePicker today={todayIso} picked={f.days} onChange={days => set({ days })} />}
      {datesEmpty && <p className="rset-warn" role="alert">Tap at least one date.</p>}

      <div className="rset-row">
        {f.mode !== 'dates' && <label className="rset-field">Customers can order
          <select value={f.ahead} onChange={e => set({ ahead: Number(e.target.value) })}>{aheadOptions.map(n => <option key={n} value={n}>up to {n} day{n === 1 ? '' : 's'} ahead</option>)}</select></label>}
        <label className="rset-check"><input type="checkbox" checked={f.sameDay} onChange={e => set({ sameDay: e.target.checked })} />Accept same-day orders</label>
        {f.sameDay && <label className="rset-field">Stop same-day orders at
          <input type="time" value={f.cutoff} onChange={e => set({ cutoff: e.target.value })} /><small>Leave empty for no cut-off.</small></label>}
      </div>

      <div className="rset-preview" aria-live="polite"><b>Customers can choose</b>
        {preview.length
          ? <ul>{preview.slice(0, 10).map(d => <li key={d}>{deliveryText(d, todayIso)}</li>)}{preview.length > 10 && <li>+{preview.length - 10} more</li>}</ul>
          : <p>No days. Customers can't order until you add delivery days.</p>}
      </div>

    </div>
    </Fold>
    <Fold title="Charges and order rules" hint="Minimum order, delivery charge, timings">
    <div className="rset-body">
      <label className="rset-field">Minimum order (₹)
        <input type="number" min="0" step="1" inputMode="numeric" value={f.minOrder} onChange={e => set({ minOrder: e.target.value })} />
        <small>Customers can't place an order below this amount. 0 means no minimum.</small></label>
      <div className="rset-block" role="radiogroup" aria-label="Delivery charge">
        <b>Delivery charge</b>
        <div className="rset-modes">{[['fixed', 'Fixed charge'], ['distance', 'By distance']].map(([v, label]) => <label key={v} className={f.chargeMode === v ? 'rset-mode on' : 'rset-mode'}><input type="radio" name="charge-mode" checked={f.chargeMode === v} onChange={() => set({ chargeMode: v })} />{label}</label>)}</div>
        {f.chargeMode === 'distance'
          ? <small>The customer orders without a delivery charge. You set it on each order (Orders → Set delivery charge) and the customer sees the new total, then pays.</small>
          : <div className="rset-row">
              <label className="rset-field">Delivery charge (₹)<input type="number" min="0" step="1" inputMode="numeric" aria-label="Delivery charge" value={f.fee} onChange={e => set({ fee: e.target.value })} /><small>0 means free delivery.</small></label>
              <label className="rset-field">Free delivery above (₹)<input type="number" min="1" step="1" inputMode="numeric" aria-label="Free delivery above" value={f.freeAbove} onChange={e => set({ freeAbove: e.target.value })} placeholder="optional" /><small>Orders at or above this amount pay no delivery.</small></label>
            </div>}
        {(!feeOk || !freeOk) && <p className="rset-warn" role="alert">Enter a delivery charge of 0 or more, and a free-delivery amount above 0.</p>}
      </div>
      <div className="rset-row">
        <label className="rset-field">Usual preparation time (minutes)<input type="number" min="5" max="480" inputMode="numeric" aria-label="Preparation time" value={f.prep} onChange={e => set({ prep: e.target.value })} placeholder="e.g. 40" /><small>Customers see "Ready around …". Leave empty to hide it.</small></label>
        <label className="rset-field">Cancel unpaid UPI orders after (minutes)<input type="number" min="5" max="1440" inputMode="numeric" aria-label="Cancel unpaid UPI after" value={f.unpaidCancel} onChange={e => set({ unpaidCancel: e.target.value })} placeholder="never" /><small>Only for UPI orders where the customer has not paid or said they paid. Empty means never.</small></label>
      </div>
      {(!prepOk || !cancelOk) && <p className="rset-warn" role="alert">Preparation time: 5 to 480 minutes. Cancel after: 5 to 1440 minutes.</p>}
    </div>
    </Fold>
    <Fold title="UPI payments" hint="UPI ID and on or off">
    <div className="rset-body">
      <div className="rset-switch"><div><b>Accept UPI payments</b><small>{r.upi_enabled === false ? 'UPI is off. Customers can only choose cash on delivery.' : 'Customers can pay by UPI. Switch off if UPI is down; orders already placed are not affected.'}</small></div>
        <button type="button" role="switch" aria-checked={r.upi_enabled !== false} aria-label="Accept UPI payments" className={r.upi_enabled === false ? 'switch' : 'switch on ok'} onClick={() => onSave({ upi_enabled: r.upi_enabled === false })}><i/></button></div>
      <label className="rset-field">UPI ID for {r.name}
        <input value={f.upi} onChange={e => set({ upi: e.target.value })} placeholder="e.g. saltsaffron@okaxis" autoCapitalize="none" autoCorrect="off" spellCheck="false" aria-label="UPI ID" aria-invalid={!upiOk} />
        <small>Customers who choose UPI get a "Pay with UPI" button for this ID. Leave empty to hide it. Each restaurant has its own.</small></label>
      <label className="rset-check rset-lowstock"><input type="checkbox" aria-label="Personal UPI ID" checked={f.upiPersonal} onChange={e => set({ upiPersonal: e.target.checked })} />This is a personal UPI ID, not a business one <small>UPI apps often show "request type not supported" when a personal ID gets a pre-filled amount. Tick this and the Pay button and QR leave the amount out. The customer types it, and we show them exactly how much. A business (merchant) UPI ID fills the amount in on its own.</small></label>
      {!upiOk && <p className="rset-warn" role="alert">That doesn't look like a UPI ID. It looks like name@bank.</p>}
    </div>
    </Fold>
    <Fold title="Alerts" hint="Low stock and phone notifications">
    <div className="rset-body">
      <label className="rset-check rset-lowstock"><input type="checkbox" aria-label="Low-stock alerts" checked={f.lowStock} onChange={e => set({ lowStock: e.target.checked })} />Alert me when an ingredient runs low <small>A notification once when stock falls to its reorder level. {r.name} only.</small></label>
      <div className="rset-alerts">
        <b>Phone alerts</b>
        <p>Get a notification on your phone for every new customer order at {r.name}, even when the dashboard is closed. Free, using the ntfy app.</p>
        <ol><li>Install the <b>ntfy</b> app (Android or iPhone).</li><li>Make a topic below and subscribe to it in the app.</li><li>Press <b>Send test</b>, then <b>Save</b>.</li></ol>
        <div className="rset-field"><span>Alert topic</span>
          <div className="rset-inline">
            <input aria-label="Alert topic" value={f.topic} onChange={e => set({ topic: e.target.value })} placeholder="Leave empty to switch alerts off" autoCapitalize="none" autoCorrect="off" spellCheck="false" />
            <button type="button" className="rset-mini" onClick={makeTopic}>Make one</button>
            <button type="button" className="rset-mini" disabled={!f.topic.trim() || !topicOk} onClick={sendTest}>Send test</button>
          </div>
          <small>Keep it private: anyone who knows it can read these alerts. They contain only the order reference, total and delivery date.</small></div>
        {testMsg && <p className="rset-note" role="status">{testMsg}</p>}
        {!topicOk && <p className="rset-warn" role="alert">Use 8 to 64 letters, numbers, dashes or underscores.</p>}
      </div>

    </div>
    </Fold>
    <Fold title="Customer links" hint="WhatsApp, reviews and ratings">
    <div className="rset-body">
      <label className="rset-field rset-wa">WhatsApp group link
        <input type="url" inputMode="url" placeholder="https://chat.whatsapp.com/…" value={f.whatsapp} onChange={e => set({ whatsapp: e.target.value })} />
        <small>Shown as "Join our WhatsApp group" on {r.name}'s pages.</small></label>
      {!waOk && <p className="rset-warn" role="alert">Use a group invite link that starts with https://chat.whatsapp.com/</p>}
      <div className="rset-switch"><div><b>Ask for a star rating</b><small>{r.rating_enabled ? 'After delivery, customers can rate their order with stars. Ratings show in Reports.' : 'Off. Customers are not asked to rate with stars. The Google review card is separate.'}</small></div>
        <button type="button" role="switch" aria-checked={Boolean(r.rating_enabled)} aria-label="Ask for a star rating" className={r.rating_enabled ? 'switch on ok' : 'switch'} onClick={() => onSave({ rating_enabled: !r.rating_enabled })}><i/></button></div>
      <label className="rset-field rset-help">Help WhatsApp number for {r.name}
        <input type="tel" inputMode="tel" aria-label="Help WhatsApp number" placeholder="e.g. 91221 32363 or https://wa.me/919122132363" value={f.help} onChange={e => set({ help: e.target.value })} />
        <small>Customers see "Need help? Chat on WhatsApp" on {r.name}'s pages and orders, and the message starts with their order number. Leave empty to hide it.</small></label>
      {!helpOkF && <p className="rset-warn" role="alert">Enter a WhatsApp number (10 digits, or with country code) or a https://wa.me/… link.</p>}
      <label className="rset-field rset-review">Google review link
        <input type="url" inputMode="url" aria-label="Google review link" placeholder="https://g.page/r/…/review" value={f.review} onChange={e => set({ review: e.target.value })} />
        <small>Customers see "Leave us a Google review" on {r.name}'s main page, and a review card after their order is delivered. Leave empty to hide it.</small></label>
      {!reviewOkF && <p className="rset-warn" role="alert">Use the Google review link (it starts with https://g.page/ or https://www.google.com/).</p>}

    </div>
    </Fold>
    {blocked.length > 0 && <p className="rset-warn" role="alert">Fix {blocked.join(', ')} before saving.</p>}
    <button className="primary rset-save" disabled={blocked.length > 0}>Save for {r.name}</button>
  </form>
}

/* Is the kitchen screen ready to catch orders? Connection, sound and screen-awake at a glance. */
export function LiveStrip({ open, snoozed, snoozeUntil, onSnooze, onResume, live, soundOn, soundReady, onSound, onUnlock, awake, awakeSupported, onAwake }) {
  if (!open) {   // closed: only the things that need action stay on screen
    if (live && !snoozed && !(soundOn && !soundReady)) return null
    return <div className="live-strip" role="status">
      {!live && <span className="ls-pill bad"><i aria-hidden="true" />Offline. New orders may not show. Reconnecting…</span>}
      {soundOn && snoozed && <button type="button" className="ls-chip warn" onClick={onResume}>Sound paused · Resume</button>}
      {soundOn && !soundReady && <button type="button" className="ls-chip warn" onClick={onUnlock}>Tap to enable sound</button>}
    </div>
  }
  return <div className="live-strip open" id="alert-controls" role="status">
    <span className={live ? 'ls-pill ok' : 'ls-pill bad'}><i aria-hidden="true" />{live ? 'Live' : 'Offline. New orders may not show. Reconnecting…'}</span>
    <button type="button" className={soundOn ? 'ls-chip on' : 'ls-chip'} aria-pressed={soundOn} onClick={onSound}>{soundOn ? 'Sound on' : 'Sound off'}</button>
    {soundOn && !snoozed && onSnooze && <><button type="button" className="ls-chip" onClick={() => onSnooze(15)}>Snooze 15 min</button><button type="button" className="ls-chip" onClick={() => onSnooze(0)}>Mute tonight</button></>}
    {soundOn && snoozed && <button type="button" className="ls-chip warn" onClick={onResume}>Paused until {new Date(snoozeUntil).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })} · Resume</button>}
    {soundOn && !soundReady && <button type="button" className="ls-chip warn" onClick={onUnlock}>Tap to enable sound</button>}
    {awakeSupported && <button type="button" className={awake ? 'ls-chip on' : 'ls-chip'} aria-pressed={awake} onClick={onAwake}>{awake ? 'Screen stays on' : 'Screen may sleep'}</button>}
  </div>
}

/* Spam limits that apply to BOTH restaurants (a customer's orders are counted across both). 0 = no limit. */
export function OrderLimitsSettings({ limits, onSave }) {
  const toForm = () => ({ h: String(limits.per_phone_hour), d: String(limits.per_phone_day), c: String(limits.per_connection_hour) })
  const [f, setF] = useState(toForm)
  useEffect(() => { setF(toForm()) }, [limits.per_phone_hour, limits.per_phone_day, limits.per_connection_hour])
  const valid = (v, max) => /^\d+$/.test(f[v.key]) && Number(f[v.key]) <= max
  const fields = [
    { key: 'h', label: 'Orders per phone number, per hour', max: 100, hint: 'Default 3.' },
    { key: 'd', label: 'Orders per phone number, per day', max: 500, hint: 'Default 8.' },
    { key: 'c', label: 'Orders per connection, per hour', max: 500, hint: 'Default 20. Stops one device or network sending many orders with different phone numbers.' },
  ]
  const ok = fields.every(x => valid(x, x.max))
  const submit = (e) => { e.preventDefault(); if (ok) onSave({ per_phone_hour: Number(f.h), per_phone_day: Number(f.d), per_connection_hour: Number(f.c) }) }
  return <form className="panel lset" onSubmit={submit}>
    <div className="panel-heading"><div><h3>Order limits · both restaurants</h3><p>These stop spam orders. A customer's orders are counted across Salt &amp; Saffron and Oven &amp; Chives together, so one setting covers both.</p></div></div>
    <div className="rset-body">
      <div className="rset-row">
        {fields.map(x => <label className="rset-field" key={x.key}>{x.label}
          <input inputMode="numeric" value={f[x.key]} onChange={e => setF(cur => ({ ...cur, [x.key]: e.target.value }))} aria-invalid={!valid(x, x.max)} />
          <small>{x.hint}</small></label>)}
      </div>
      {!ok && <p className="lset-warn" role="alert">Use whole numbers: up to 100 per hour per phone, and up to 500 for the others.</p>}
      <p className="lset-note">0 means no limit. Phone numbers must always be a valid 10-digit mobile number (spaces and +91 are fine). Orders you enter yourself in the dashboard are never limited. Customers only see a plain message when a limit is reached.</p>
      <button className="primary lset-save" disabled={!ok}>Save order limits</button>
    </div>
  </form>
}

/* System notification for a new order. Only shown when the app is in the background, because the
   in-app popup and sound already cover the case where it is open. */
export function systemNotify(order, restaurantName, kind = 'New order') {
  try {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted' || !document.hidden) return
    const title = `${kind} · ${restaurantName}`
    const opts = { body: `${order.id} · ₹${order.total} · ${order.customer}`, tag: order.id, renotify: true, requireInteraction: true, vibrate: [200, 100, 200], icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { url: '/' } }
    if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistration().then(reg => reg ? reg.showNotification(title, opts) : new Notification(title, opts)).catch(() => {})
    else new Notification(title, opts)
  } catch { /* notifications are optional */ }
}

/* Install the app to the home screen + allow notifications on this device. */
const VAPID_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY
const keyBytes = (b64) => { const pad = '='.repeat((4 - b64.length % 4) % 4), raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...raw].map(c => c.charCodeAt(0))) }

export function AppInstallCard({ notify, restaurant, restaurants = [] }) {
  const pushOk = Boolean(VAPID_KEY) && typeof window !== 'undefined' && 'PushManager' in window && 'serviceWorker' in navigator && Boolean(supabase)
  const [pushOn, setPushOn] = useState(false), [pushBusy, setPushBusy] = useState(false)
  const ids = restaurants.map(r => r.id).filter(Boolean), idKey = ids.join(',')
  useEffect(() => {   // is this phone already subscribed for the restaurant being managed?
    setPushOn(false)
    if (!pushOk || !ids.length) return
    let alive = true
    navigator.serviceWorker.ready.then(reg => reg.pushManager.getSubscription()).then(sub => {
      if (!sub || !alive) return
      return supabase.from('push_subscriptions').select('endpoint, restaurant_id').eq('endpoint', sub.endpoint).then(({ data }) => { if (alive) setPushOn(ids.every(id => (data || []).some(r => r.restaurant_id === id))) })
    }).catch(() => {})
    return () => { alive = false }
  }, [pushOk, idKey])
  const turnPushOn = async () => {
    setPushBusy(true)
    try {
      const p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
      if (p !== 'granted') return notify && notify('Notifications are blocked for this site')
      const reg = await navigator.serviceWorker.ready
      const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_KEY) })
      const j = sub.toJSON()
      const { error } = await supabase.from('push_subscriptions').upsert(ids.map(id => ({ endpoint: j.endpoint, restaurant_id: id, p256dh: j.keys.p256dh, auth: j.keys.auth })))
      if (error) return notify && notify(`Could not turn on alerts: ${error.message}`)
      setPushOn(true); notify && notify('Closed-app alerts on for both restaurants')
    } catch (e) { notify && notify(`Could not turn on alerts: ${e.message || 'unknown error'}`) } finally { setPushBusy(false) }
  }
  const turnPushOff = async () => {
    setPushBusy(true)
    try {
      const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription()
      if (sub) await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
      setPushOn(false); notify && notify('Closed-app alerts off')
    } catch { /* ignore */ } finally { setPushBusy(false) }
  }
  const supported = typeof Notification !== 'undefined'
  const [perm, setPerm] = useState(() => supported ? Notification.permission : 'unsupported')
  const [prompt, setPrompt] = useState(null)
  const standalone = () => { try { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true } catch { return false } }
  const [installed, setInstalled] = useState(standalone)
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent || '')
  useEffect(() => {
    const onPrompt = (e) => { e.preventDefault(); setPrompt(e) }
    const onInstalled = () => { setInstalled(true); setPrompt(null) }
    window.addEventListener('beforeinstallprompt', onPrompt); window.addEventListener('appinstalled', onInstalled)
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled) }
  }, [])
  const install = async () => { if (!prompt) return; prompt.prompt(); try { await prompt.userChoice } catch { /* ignore */ } setPrompt(null) }
  const ask = async () => { try { const p = await Notification.requestPermission(); setPerm(p); if (p === 'granted') { const reg = await navigator.serviceWorker?.getRegistration(); const opts = { body: 'You will see new orders here when the app is in the background.', icon: '/icons/icon-192.png', tag: 'test' }; reg ? reg.showNotification('Notifications are on', opts) : new Notification('Notifications are on', opts); notify && notify('Notifications turned on') } } catch { /* ignore */ } }
  return <section className="panel appcard">
    <div className="panel-heading"><div><h3>App &amp; notifications · this device</h3><p>Add the app to your home screen and get a notification when a new order comes in.</p></div></div>
    <div className="rset-body">
      <div className="app-row"><div><b>Home screen app</b><small>{installed ? 'Installed. You are using the app.' : prompt ? 'Opens full screen, like any other app.' : ios ? 'On iPhone: tap the Share button, then "Add to Home Screen".' : 'In Chrome, open the menu and choose "Install app" or "Add to Home screen".'}</small></div>
        {installed ? <span className="stock">Installed</span> : prompt ? <button className="primary app-btn" onClick={install}>Install app</button> : null}</div>
      <div className="app-row"><div><b>New-order notifications</b><small>{perm === 'granted' ? 'On for this device. Shown when the app is in the background.' : perm === 'denied' ? 'Blocked. Allow notifications for this site in your browser settings.' : perm === 'unsupported' ? (ios && !installed ? 'On iPhone, add the app to your home screen first, then turn this on.' : 'This browser does not support notifications.') : 'Off. Turn on to see new orders even when you are in another app.'}</small></div>
        {perm === 'default' && <button className="primary app-btn" onClick={ask}>Turn on</button>}{perm === 'granted' && <span className="stock">On</span>}</div>
      {!pushOk && <div className="app-row"><div><b>Alerts when the app is closed</b><small>{!VAPID_KEY ? 'Not set up yet: this version of the app was built without the VITE_VAPID_PUBLIC_KEY setting. Add it in Vercel, then redeploy.' : !supabase ? 'Not available: the app is not connected to Supabase.' : !('serviceWorker' in navigator) || !('PushManager' in window) ? (ios && !installed ? 'On iPhone this only works from the home screen app. Tap Share, then Add to Home Screen, and open the app from there.' : 'This browser does not support closed-app alerts. Try Chrome on Android, or the installed home screen app on iPhone.') : 'Not available right now.'}</small></div></div>}
      {pushOk && ids.length > 0 && <div className="app-row"><div><b>Alerts when the app is closed · all restaurants</b><small>{pushOn ? 'On for this phone. New orders from any restaurant reach you even when the app is closed. The alert names the restaurant.' : 'Off. Turn on to get new orders from every restaurant, even when the app is closed.'}</small></div>
        {pushOn ? <button className="text-btn" disabled={pushBusy} onClick={turnPushOff}>Turn off</button> : <button className="primary app-btn" disabled={pushBusy} onClick={turnPushOn}>Turn on</button>}</div>}
      <p className="lset-note">{pushOk ? 'Alerts for a closed app come from the server. The phone alert topic above (ntfy) is a separate backup.' : 'Notifications appear while the app is open or in the background. If the app is fully closed, phone alerts (the topic above, via ntfy) still reach you.'}</p>
    </div>
  </section>
}

/* Combined sales of both restaurants against a goal the owner sets (for example "London trip", 1L). */
const inr = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN')
const short = (n) => { const v = Math.abs(Number(n) || 0); const f = (x, u) => (Math.round(x * 10) / 10).toString().replace(/\.0$/, '') + u; return v >= 1e7 ? '₹' + f(v / 1e7, ' Cr') : v >= 1e5 ? '₹' + f(v / 1e5, 'L') : v >= 1e3 ? '₹' + f(v / 1e3, 'K') : '₹' + Math.round(v) }
export const parseMoney = (text) => {   // "100000", "1,00,000", "50k", "1L", "1.5 lakh", "2cr"
  const m = String(text || '').trim().toLowerCase().replace(/[₹,\s]/g, '').match(/^(\d+(?:\.\d+)?)(k|l|lac|lakh|lakhs|cr|crore)?$/)
  if (!m) return NaN
  const mult = { k: 1e3, l: 1e5, lac: 1e5, lakh: 1e5, lakhs: 1e5, cr: 1e7, crore: 1e7 }[m[2]] || 1
  return Math.round(Number(m[1]) * mult)
}
const GOAL_COLORS = { 'salt-and-saffron': '#B84E24', 'oven-and-chives': '#4F7A57' }
const GOAL_FALLBACK = ['#B84E24', '#4F7A57', '#C9922F', '#5B6EAE']

export function GoalCard({ goal, onSave }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(''), [target, setTarget] = useState(''), [start, setStart] = useState('')
  const open = () => { setName(goal.name); setTarget(String(goal.target)); setStart(goal.start_date); setEditing(true) }
  const targetNum = parseMoney(target), valid = name.trim().length > 0 && targetNum > 0 && /^\d{4}-\d{2}-\d{2}$/.test(start)
  const total = Number(goal.total) || 0, tgt = Number(goal.target) || 1
  const pct = Math.min(100, Math.floor((total / tgt) * 100)), done = total >= tgt
  const parts = (goal.by_restaurant || []).map((r, i) => ({ ...r, sales: Number(r.sales) || 0, color: GOAL_COLORS[r.slug] || GOAL_FALLBACK[i % GOAL_FALLBACK.length] }))
  const save = (e) => { e.preventDefault(); if (!valid) return; onSave({ name: name.trim(), target: targetNum, start_date: start }); setEditing(false) }
  return <section className="panel goalcard" aria-label="Sales goal">
    <div className="goal-head">
      <div><span className="hero-kicker goal-kicker">SALES GOAL</span><h3 className="goal-name">{goal.name}</h3></div>
      <button className="text-btn" onClick={open}>Edit goal</button>
    </div>
    <div className="goal-line"><b className="goal-pct">{pct}%</b><span>{done ? 'You got it! 🎉' : `${short(total)} of ${short(tgt)}`}</span></div>
    <div className="goal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`${goal.name}: ${pct}% of the goal`}>
      {parts.map(p => <span key={p.restaurant_id} className="goal-seg" style={{ width: `${Math.min(100, (p.sales / tgt) * 100)}%`, background: p.color }} title={`${p.name} ${inr(p.sales)}`} />)}
    </div>
    <div className="goal-parts">{parts.map(p => <span key={p.restaurant_id}><i style={{ background: p.color }} />{p.name} <b>{short(p.sales)}</b></span>)}</div>
    <p className="goal-note">{done ? `Goal reached with ${inr(total)}.` : `${inr(tgt - total)} to go.`} Sales since {new Date(goal.start_date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}, both restaurants together, cancelled orders left out.</p>
    {editing && <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Edit goal" onClick={e => e.target === e.currentTarget && setEditing(false)}>
      <form className="modal goal-form" onSubmit={save}>
        <h3>Sales goal</h3>
        <label>What are you saving for?<input value={name} onChange={e => setName(e.target.value)} maxLength={40} placeholder="e.g. London trip" aria-label="Goal name" /></label>
        <label>Target amount<input value={target} onChange={e => setTarget(e.target.value)} inputMode="text" placeholder="e.g. 1L or 100000" aria-label="Goal target" aria-invalid={!(targetNum > 0)} /><small>{targetNum > 0 ? inr(targetNum) : 'Type a number. You can use K, L (lakh) or Cr, like 50K or 1L.'}</small></label>
        <label>Count sales from<input type="date" value={start} onChange={e => setStart(e.target.value)} aria-label="Goal start date" /></label>
        <div className="cancel-actions"><button type="button" className="text-btn" onClick={() => setEditing(false)}>Cancel</button><button className="primary app-btn" disabled={!valid}>Save goal</button></div>
      </form>
    </div>}
  </section>
}

/* ---------- Coupon codes (both restaurants, or one) ---------- */
const couponText = (c, restaurants) => {
  const where = c.restaurant_id ? ((restaurants.find(r => r.id === c.restaurant_id) || {}).name || 'One restaurant') : 'Both restaurants'
  const off = c.kind === 'percent' ? `${Number(c.value)}% off${c.max_discount ? ` (max ₹${Number(c.max_discount)})` : ''}` : `₹${Number(c.value)} off`
  return [off, Number(c.min_order) > 0 ? `min order ₹${Number(c.min_order)}` : '', where, c.expires_on ? `expires ${new Date(c.expires_on + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : '', `used ${c.used}${c.max_uses ? ` of ${c.max_uses}` : ''}`].filter(Boolean).join(' · ')
}
export function CouponsSettings({ restaurants, notify }) {
  const [list, setList] = useState(null)
  const blank = { code: '', where: '', kind: 'percent', value: '', max: '', min: '', expires: '', uses: '' }
  const [f, setF] = useState(blank), [err, setErr] = useState('')
  const set = (patch) => setF(cur => ({ ...cur, ...patch }))
  useEffect(() => { if (!supabase) return setList([]); let alive = true; supabase.from('coupons').select('*').order('created_at', { ascending: false }).then(({ data }) => { if (alive) setList(data || []) }); return () => { alive = false } }, [])
  const couponPg = usePaged(list || [], 10, (list || []).length)
  const num = (v) => v === '' ? null : Number(v)
  const add = async (e) => {
    e.preventDefault(); setErr('')
    const code = f.code.trim().toUpperCase(), value = Number(f.value)
    if (!/^[A-Z0-9]{3,20}$/.test(code)) return setErr('The code needs 3 to 20 letters or numbers, no spaces.')
    if (!(value > 0) || (f.kind === 'percent' && value > 100)) return setErr(f.kind === 'percent' ? 'A percentage must be between 1 and 100.' : 'Enter the rupees off.')
    for (const [v, label] of [[f.max, 'maximum discount'], [f.min, 'minimum order'], [f.uses, 'number of uses']]) if (v !== '' && !(Number(v) >= 0)) return setErr(`Check the ${label}.`)
    if (list && list.some(c => c.code === code)) return setErr('That code already exists.')
    const row = { code, restaurant_id: f.where || null, kind: f.kind, value, max_discount: f.kind === 'percent' && f.max !== '' && Number(f.max) > 0 ? Number(f.max) : null, min_order: num(f.min) || 0, expires_on: f.expires || null, max_uses: f.uses !== '' && Number(f.uses) > 0 ? Number(f.uses) : null }
    if (supabase) { const { data, error } = await supabase.from('coupons').insert(row).select().single(); if (error) return setErr(error.message); setList(l => [data, ...(l || [])]) } else setList(l => [{ id: String(Date.now()), used: 0, is_active: true, ...row }, ...(l || [])])
    setF(blank); notify && notify(`Coupon ${code} added`)
  }
  const toggle = async (c) => { if (supabase) { const { error } = await supabase.from('coupons').update({ is_active: !c.is_active }).eq('id', c.id); if (error) return notify && notify(error.message) } setList(l => l.map(x => x.id === c.id ? { ...x, is_active: !c.is_active } : x)) }
  const remove = async (c) => { if (supabase) { const { error } = await supabase.from('coupons').delete().eq('id', c.id); if (error) return notify && notify(error.message) } setList(l => l.filter(x => x.id !== c.id)); notify && notify(`Coupon ${c.code} deleted`) }
  return <section className="panel couponcard" aria-label="Coupon codes">
    <div className="panel-heading"><div><h3>Coupon codes</h3><p>Customers type a code at checkout. The discount is worked out on the server, so it can't be changed in the browser.</p></div></div>
    <form className="rset-body" onSubmit={add}>
      <div className="rset-row">
        <label className="rset-field">Code<input aria-label="Coupon code name" value={f.code} onChange={e => set({ code: e.target.value.toUpperCase() })} placeholder="WELCOME50" maxLength={20} autoCapitalize="characters" /></label>
        <label className="rset-field">Works at<select aria-label="Coupon applies to" value={f.where} onChange={e => set({ where: e.target.value })}><option value="">Both restaurants</option>{restaurants.map(r => <option key={r.id} value={r.id}>{r.name} only</option>)}</select></label>
      </div>
      <div className="rset-row">
        <label className="rset-field">Type<select aria-label="Coupon type" value={f.kind} onChange={e => set({ kind: e.target.value })}><option value="percent">Percent off</option><option value="flat">Rupees off</option></select></label>
        <label className="rset-field">{f.kind === 'percent' ? 'Percent' : 'Rupees'}<input aria-label="Coupon value" inputMode="decimal" value={f.value} onChange={e => set({ value: e.target.value })} placeholder={f.kind === 'percent' ? '10' : '50'} /></label>
        {f.kind === 'percent' && <label className="rset-field">Max discount (₹)<input aria-label="Coupon max discount" inputMode="numeric" value={f.max} onChange={e => set({ max: e.target.value })} placeholder="optional" /></label>}
      </div>
      <div className="rset-row">
        <label className="rset-field">Minimum order (₹)<input aria-label="Coupon minimum order" inputMode="numeric" value={f.min} onChange={e => set({ min: e.target.value })} placeholder="0" /></label>
        <label className="rset-field">Expires on<input type="date" aria-label="Coupon expiry" value={f.expires} onChange={e => set({ expires: e.target.value })} /></label>
        <label className="rset-field">Total uses<input aria-label="Coupon total uses" inputMode="numeric" value={f.uses} onChange={e => set({ uses: e.target.value })} placeholder="no limit" /></label>
      </div>
      {err && <p className="lset-warn" role="alert">{err}</p>}
      <button className="primary app-btn">Add coupon</button>
    </form>
    <ul className="coupon-list">{couponPg.items.map(c => <li key={c.id} className={c.is_active ? 'coupon-row' : 'coupon-row off'}>
      <div><b>{c.code}</b><small>{couponText(c, restaurants)}</small></div>
      <div className="coupon-act"><button type="button" role="switch" aria-checked={c.is_active} aria-label={`${c.code} active`} className={c.is_active ? 'switch on ok' : 'switch'} onClick={() => toggle(c)}><i /></button><button type="button" className="text-btn" onClick={() => remove(c)}>Delete</button></div>
    </li>)}{list && !list.length && <li className="coupon-empty">No coupons yet.</li>}</ul><Pager p={couponPg} />
  </section>
}

/* ---------- Backup: download your data ---------- */
const csvCell = (v) => { const t = v == null ? '' : String(v); return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t }
const toCsv = (rows) => '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n')
const download = (name, text, type) => { try { localStorage.setItem('last-backup', String(Date.now())) } catch { /* optional */ } const url = URL.createObjectURL(new Blob([text], { type })), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000) }
const itemsText = (items) => (Array.isArray(items) ? items : []).map(i => typeof i === 'string' ? i : `${i.quantity} × ${i.name}`).join('; ')
export function BackupCard({ restaurants, notify }) {
  const [busy, setBusy] = useState('')
  const stamp = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  const nameOf = (id) => (restaurants.find(r => r.id === id) || {}).name || ''
  const get = async (table, select = '*') => { const { data, error } = await supabase.from(table).select(select); if (error) throw new Error(`${table}: ${error.message}`); return data || [] }
  const run = async (kind) => {
    if (!supabase) return notify && notify('Backups need Supabase')
    setBusy(kind)
    try {
      if (kind === 'orders') {
        const o = (await get('orders')).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
        download(`orders-${stamp}.csv`, toCsv([['Restaurant', 'Order number', 'Placed at (IST)', 'Delivery date', 'Status', 'Customer', 'Phone', 'Address', 'Payment', 'Items', 'Coupon', 'Discount', 'Total', 'Cancel reason'],
          ...o.map(x => [nameOf(x.restaurant_id), x.order_number, new Date(x.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }), x.delivery_date, x.status, x.customer_name, x.customer_phone, x.delivery_address, x.payment_method, itemsText(x.items), x.coupon_code, x.discount, x.total, x.cancel_reason])]), 'text/csv')
      } else if (kind === 'menu') {
        const r = await get('recipes', '*, recipe_ingredients(*)')
        download(`menu-recipes-${stamp}.csv`, toCsv([['Restaurant', 'Dish', 'Category', 'Price', 'Food cost %', 'Prep minutes', 'On menu', 'Ingredients', 'Method'],
          ...r.map(x => [nameOf(x.restaurant_id), x.name, x.category, x.selling_price, x.food_cost, x.prep_minutes, x.is_published ? 'yes' : 'no', (x.recipe_ingredients || []).map(i => `${i.quantity ?? ''} ${i.unit ?? ''} ${i.ingredient_name ?? ''}`.trim()).join('; '), String(x.instructions || '').replace(/\n/g, ' | ')])]), 'text/csv')
      } else if (kind === 'stock') {
        const s = await get('inventory_items')
        download(`stock-${stamp}.csv`, toCsv([['Restaurant', 'Item', 'In stock', 'Unit', 'Reorder level', 'Unit cost'], ...s.map(x => [nameOf(x.restaurant_id), x.name, x.current_stock, x.unit, x.reorder_level, x.unit_cost])]), 'text/csv')
      } else {
        const [orders, recipes, stock, goal, coupons] = await Promise.all([get('orders'), get('recipes', '*, recipe_ingredients(*)'), get('inventory_items'), get('sales_goal'), get('coupons')])
        download(`kitchen-backup-${stamp}.json`, JSON.stringify({ exported_at: new Date().toISOString(), restaurants, orders, recipes, inventory_items: stock, sales_goal: goal, coupons }, null, 2), 'application/json')
      }
      notify && notify('Download started')
    } catch (e) { notify && notify(`Could not download: ${e.message}`) } finally { setBusy('') }
  }
  const btn = (kind, label) => <button type="button" className="text-btn backup-btn" disabled={Boolean(busy)} onClick={() => run(kind)}>{busy === kind ? 'Preparing…' : label}</button>
  let lastBackup = 0; try { lastBackup = Number(localStorage.getItem('last-backup')) || 0 } catch { /* optional */ }
  const backupDays = lastBackup ? Math.floor((Date.now() - lastBackup) / 864e5) : null
  return <section className="panel backupcard" aria-label="Backup">
    {(backupDays === null || backupDays > 7) && <p className="backup-warn" role="alert">{backupDays === null ? 'You have not downloaded a backup on this device yet. Download one now.' : `Your last backup was ${backupDays} days ago. Download a fresh one.`}</p>}
    <div className="panel-heading"><div><h3>Backup · download your data</h3><p>Both restaurants together. Spreadsheets open in Excel or Google Sheets. The full backup keeps everything in one file.</p></div></div>
    <div className="rset-body backup-row">{btn('orders', 'Orders (spreadsheet)')}{btn('menu', 'Menu & recipes (spreadsheet)')}{btn('stock', 'Stock (spreadsheet)')}{btn('full', 'Full backup (file)')}</div>
  </section>
}

/* ---------- Team: who can do what (owner only) ---------- */
const ROLE_TEXT = { owner: 'Owner: everything', cook: 'Cook: orders and To cook', delivery: 'Delivery: orders and payments' }
const ROLE_HELP = 'Owner: everything, including Settings and Team. Cook: Orders and To cook. Delivery: Orders and Payments.'
export function TeamCard({ notify }) {
  const [team, setTeam] = useState(null), [email, setEmail] = useState(''), [role, setRole] = useState('cook'), [err, setErr] = useState('')
  const load = () => { if (!supabase) return setTeam([]); supabase.rpc('list_staff').then(({ data }) => setTeam(data || [])) }
  const teamPg = usePaged(team || [], 10, (team || []).length)
  useEffect(load, [])
  const save = async (e, r = role, em = email) => {
    e && e.preventDefault(); setErr('')
    if (!/^\S+@\S+\.\S+$/.test(em.trim())) return setErr('Enter the email the person signs in with.')
    if (!supabase) return
    const { error } = await supabase.rpc('set_staff_role', { p_email: em.trim(), p_role: r })
    if (error) return setErr((error.message || '').replace(/^ROLE:\s*/, ''))
    setEmail(''); load(); notify && notify(r === 'remove' ? 'Access removed' : 'Role saved')
  }
  return <section className="panel teamcard" aria-label="Team">
    <div className="panel-heading"><div><h3>Team · who can do what</h3><p>Give each person their own sign-in under Authentication → Users in Supabase, then give them a role here. Only owners can change settings.</p></div>
    <p className="role-help">{ROLE_HELP}</p></div>
    <form className="rset-body" onSubmit={save}>
      <div className="rset-row">
        <label className="rset-field">Email<input type="email" aria-label="Team email" value={email} onChange={e => setEmail(e.target.value)} placeholder="cook@example.com" autoCapitalize="none" /></label>
        <label className="rset-field">Role<select aria-label="Team role" value={role} onChange={e => setRole(e.target.value)}><option value="cook">Cook</option><option value="delivery">Delivery</option><option value="owner">Owner</option></select></label>
      </div>
      <small className="lset-note">{ROLE_TEXT[role]}</small>
      {err && <p className="lset-warn" role="alert">{err}</p>}
      <button className="primary app-btn">Save role</button>
    </form>
    <ul className="coupon-list team-list">{teamPg.items.map(m => <li key={m.email} className="team-row"><div><b>{m.email}</b><small>{ROLE_TEXT[m.role] || m.role}</small></div><div className="coupon-act"><button type="button" className="text-btn" onClick={() => save(null, 'remove', m.email)}>Remove</button></div></li>)}{team && !team.length && <li className="coupon-empty">No roles saved yet. Everyone who signs in is an owner until you add the first role.</li>}</ul><Pager p={teamPg} />
  </section>
}

/* Ten rows to a page for every admin list */
export function usePaged(list, size = 10, resetKey = '') {
  const [page, setPage] = useState(0)
  useEffect(() => { setPage(0) }, [resetKey])
  const pages = Math.max(1, Math.ceil(list.length / size)), cur = Math.min(page, pages - 1)
  return { items: list.slice(cur * size, cur * size + size), page: cur, pages, setPage, total: list.length, size }
}
export function Pager({ p }) {
  if (!p || p.pages <= 1) return null
  return <nav className="pager" aria-label="Pages"><button type="button" className="app-btn" disabled={p.page === 0} onClick={() => p.setPage(p.page - 1)}>Previous</button><span>Page {p.page + 1} of {p.pages} · {p.total} total</span><button type="button" className="app-btn" disabled={p.page >= p.pages - 1} onClick={() => p.setPage(p.page + 1)}>Next</button></nav>
}

/* One list of everything that needs the kitchen's attention right now */
export function NeedsAttention({ orders, inventory, go }) {
  const live = orders.filter(o => o.status !== 'Cancelled' && o.status !== 'Delivered')
  const rows = [
    [live.filter(o => o.deliveryFeePending).length, 'waiting for a delivery charge', 'Orders'],
    [live.filter(o => o.paymentStatus === 'pending' && o.paymentClaimedAt).length, 'UPI payments to check', 'Payments'],
    [live.filter(o => o.paymentStatus === 'pending' && !o.paymentClaimedAt && !o.deliveryFeePending).length, 'UPI orders not paid yet', 'Payments'],
    [live.filter(o => o.status === 'New' && o.paymentStatus !== 'pending' && !o.deliveryFeePending).length, 'new orders to start', 'Orders'],
    [(inventory || []).filter(i => i.stock <= i.reorder).length, 'ingredients low on stock', 'Inventory'],
  ].filter(r => r[0] > 0)
  return <section className="panel attention" aria-label="Needs attention">
    <h3>Needs attention</h3>
    {rows.length ? <ul>{rows.map(([n, label, page]) => <li key={label}><b>{n}</b><span>{label}</span><button type="button" className="text-btn" onClick={() => go(page)}>Open</button></li>)}</ul> : <p className="attention-ok">All caught up ✓</p>}
  </section>
}

export function HelpPage() {
  const items = [
    ['Add or change a dish', 'Recipes → New recipe. Open a dish to add a photo, plates per day, half plate, sizes and extras, or to mark it sold out for today.'],
    ['Handle a new order', 'Orders → tap Start cooking, then Mark ready, then Mark delivered. UPI orders can start cooking only after you confirm the payment.'],
    ['Set a delivery charge', 'On an order that says "Delivery charge needed", tap Set delivery charge, pick an amount and save. The customer sees it at once.'],
    ['Confirm a UPI payment', 'When the sound plays and a popup appears, check your UPI app, then press Accept. Press Reject with a reason if the money did not arrive.'],
    ['Cancel an order', 'Change its status to Cancelled and give a reason. The customer sees the reason, and the ingredients go back into stock.'],
    ['Close the kitchen', 'Use the Open / Closed switch at the top. Customers see your closing message and can order from the other restaurant.'],
    ['Pause the order sound', 'Tap Snooze 15 min or Mute tonight under the page title. Tap Resume to bring it back.'],
    ['Close the day', 'Reports → Today so far. Press Print for a one-page summary of sales, UPI and cash.'],
    ['Back up your data', 'Settings → Backup. Download once a week. The app reminds you when it has been too long.'],
    ['Add a team member', 'Create their sign-in in Supabase (Authentication → Users), then add their email under Settings → Team and choose Cook or Delivery.'],
  ]
  return <section className="panel help-page"><div className="panel-heading"><div><h3>Help</h3><p>The everyday jobs, in plain steps.</p></div></div>
    <ul>{items.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}</ul></section>
}
