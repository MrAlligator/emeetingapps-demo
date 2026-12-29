/* Demo E-Meeting tanpa server: menjawab permintaan halaman dengan data di localStorage. */
(function () {
  'use strict';
  const D = window.DEMO_DATA, KEY = 'emeeting-demo-v2', CHECKIN = 15, CHECKIN_EARLY = 10;
  const place = location.pathname.split('/').slice(-2)[0];
  const role = place === 'admin' ? 'admin' : 'karyawan';
  const me = role === 'admin' ? 1 : 2, isAdmin = role === 'admin';
  const query = new URLSearchParams(location.search);
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
  const time = () => new Date().toTimeString().slice(0, 8);
  const stamp = () => `${iso(new Date())} ${time()}`;
  const hhmm = s => String(s || '').slice(0, 5);
  const toMin = s => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  const mins = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]));
  const by = (list, id) => list.find(x => x.id === Number(id));
  const user = id => by(D.users, id) || { full_name: '-', dept: '-', pos: '-' };
  const code = date => `BK-${date.replace(/-/g, '')}-${[...crypto.getRandomValues(new Uint8Array(4))].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
  const nice = s => new Date(s.slice(0, 10) + 'T00:00:00').toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });

  // ---------- Penyimpanan ----------
  function seed() {
    const today = iso(new Date()), now = new Date(), cur = now.getHours() * 60 + now.getMinutes();
    const base = Math.max(0, Math.min(1439 - 120, Math.floor(cur / 15) * 15 - 30));
    const s = { day: today, bookings: [], tasks: [], notifs: [], next: 100 };
    D.meetings.forEach((m, i) => {
      let [room_id, user_id, title, agenda, day, a, b, people] = m;
      if (day === 0) {
        if (base + a < 0) { day = -1; a = 900 + a; b = 900 + b; } else { a += base; b += base; }
        a = mins(a); b = mins(b);
      }
      const date = addDays(today, day), done = day < 0 || (i !== 5 && date === today && b < mins(cur));
      s.bookings.push({
        id: i + 1, booking_code: code(date), room_id, user_id, title, agenda, meeting_date: date,
        start_time: a + ':00', end_time: b + ':00', status: done ? 'completed' : 'confirmed', cancel_reason: null, cancelled_at: null,
        notulensi: done ? 'Keputusan rapat sudah disepakati dan dibagikan ke peserta.' : null,
        notulensi_submitted_at: done ? `${date} ${b}:00` : null, notulensi_submitted_by: done ? user_id : null,
        things_to_bring: null, attachment_file: null, attachment_name: null, recurrence_group_id: null, recurrence_rule: null, people,
        // Rapat contoh yang batas check-in-nya sudah lewat dianggap sudah check-in agar tidak langsung dilepas
        checked_in_at: !done && date === today && toMin(a) + CHECKIN <= cur ? `${date} ${a}:00` : null
      });
    });
    D.tasks.forEach((t, i) => s.tasks.push({
      id: i + 1, booking_id: t[0], assigned_to: t[1], title: t[2], description: t[3], due_date: addDays(today, t[4]),
      status: t[5], created_by: t[1] === 1 ? 2 : 1, completed_at: t[5] === 'completed' ? stamp() : null, created_at: stamp()
    }));
    DB = s;
    const vendor = s.bookings[5], sync = s.bookings[10], train = s.bookings[11];
    if (vendor.status === 'confirmed') notify([1], 'meeting_reminder', vendor);
    notify([2], 'meeting_invite', sync);
    notify([2], 'meeting_invite', train);
    notifyTask(s.tasks[1]);
    notifyTask(s.tasks[0]);
    save();
    return s;
  }
  let DB = null, memory = null;
  function save() { memory = JSON.stringify(DB); try { localStorage.setItem(KEY, memory); } catch (e) { /* mode privat: cukup di memori */ } }
  function load() {
    let raw = memory;
    try { raw = localStorage.getItem(KEY) || memory; } catch (e) { /* abaikan */ }
    try { DB = raw ? JSON.parse(raw) : null; } catch (e) { DB = null; }
    if (!DB || DB.day !== iso(new Date())) seed();
    releaseNoShows();
  }
  function notify(ids, type, b, extra) {
    const room = by(D.rooms, b.room_id).name, when = `${b.meeting_date} jam ${hhmm(b.start_time)}`;
    const text = {
      meeting_invite: ['Undangan Rapat: ' + b.title, `Anda diundang ke rapat "${b.title}" pada ${when} di ${room}.`],
      meeting_updated: ['Perubahan Jadwal Rapat: ' + b.title, `Jadwal rapat "${b.title}" diperbarui menjadi ${when} - ${hhmm(b.end_time)} di ${room}.`],
      meeting_reminder: ['Pengingat Tutup Rapat: ' + b.title, `Rapat "${b.title}" (${b.meeting_date}) telah selesai. Mohon isi notulensi atau tandai selesai.`],
      meeting_cancelled: ['Rapat Dibatalkan: ' + b.title, `Rapat "${b.title}" telah dibatalkan.` + (extra && extra.reason ? ` Alasan: ${extra.reason}` : '')],
      notulensi_published: ['Notulensi Diterbitkan: ' + b.title, `Hasil dan notulensi untuk rapat "${b.title}" telah resmi diterbitkan.`]
    }[type];
    push(ids, type, text, b.id, { meeting_title: b.title, room_name: room, meeting_date: b.meeting_date, start_time: hhmm(b.start_time), end_time: hhmm(b.end_time), ...extra });
  }
  function notifyTask(t) {
    const b = by(DB.bookings, t.booking_id);
    push([t.assigned_to], 'task_assigned', ['Tugas Baru: ' + t.title, `Anda ditugaskan: "${t.title}" dari rapat "${b.title}".`], t.id, { task_id: t.id, booking_id: b.id, task_title: t.title, due_date: t.due_date, meeting_title: b.title });
  }
  function push(ids, type, text, ref, metadata) {
    [...new Set(ids)].forEach(id => DB.notifs.unshift({
      id: DB.next++, user_id: id, type, title: text[0], message: text[1], reference_id: ref,
      action_url: type === 'task_assigned' ? '/tasks.html' : type === 'meeting_cancelled' ? '/my-bookings.html' : `/dashboard.html?booking_id=${ref}`,
      is_read: 0, created_at: stamp(), metadata
    }));
  }

  // ---------- Aturan ----------
  const isHost = b => b.user_id === me;
  const joined = b => isHost(b) || b.people.includes(me);
  const manage = b => isHost(b) || isAdmin;
  const span = b => ({ from: `${b.meeting_date} ${b.start_time}`, to: `${b.meeting_date} ${b.end_time}` });
  function state(b) {
    if (b.status !== 'confirmed') return b.status;
    const s = span(b), n = stamp();
    return s.to < n ? 'pending_minutes' : s.from <= n ? 'ongoing' : 'upcoming';
  }
  function checkIn(b) {
    const now = toMin(time()), start = toMin(b.start_time), end = toMin(b.end_time), limit = start + CHECKIN;
    const open = (joined(b) || isAdmin) && b.status === 'confirmed' && !b.checked_in_at && b.meeting_date === iso(new Date()) && now >= start - CHECKIN_EARLY && now < end;
    return { can_check_in: open, check_in_until: open && now < limit && limit < end ? mins(limit) : null };
  }
  function releaseNoShows() {
    const today = iso(new Date()), now = toMin(time());
    const list = DB.bookings.filter(b => b.status === 'confirmed' && !b.checked_in_at && b.meeting_date === today && toMin(b.start_time) + CHECKIN <= now && toMin(b.end_time) > now);
    if (!list.length) return;
    const reason = 'Tidak ada check-in';
    list.forEach(b => {
      Object.assign(b, { status: 'cancelled', cancel_reason: reason, cancelled_at: stamp() });
      notify([b.user_id, ...b.people], 'meeting_cancelled', b, { reason });
    });
    save();
  }
  function view(b) {
    const r = by(D.rooms, b.room_id), br = by(D.branches, r.branch_id), h = user(b.user_id), st = state(b), can = manage(b);
    return {
      ...b, room_name: r.name, room_code: r.code, room_floor: r.floor, floor: r.floor, capacity: r.capacity, color_code: r.color_code, room_color: r.color_code,
      branch_id: br.id, branch_name: br.name, branch_city: br.city, host_id: b.user_id, host_name: h.full_name, host_department: h.dept, host_position: h.pos,
      notulis_name: b.notulensi_submitted_by ? user(b.notulensi_submitted_by).full_name : null,
      user_role: isHost(b) ? 'host' : b.people.includes(me) ? 'participant' : 'other', timing_state: st, ...checkIn(b),
      can_edit: can && (st === 'upcoming' || st === 'ongoing'), can_cancel: can && st === 'upcoming',
      can_finish: can && st === 'ongoing', can_submit_notulensi: can && (st === 'ongoing' || st === 'pending_minutes')
    };
  }
  const clash = (room, date, a, b, skip) => DB.bookings.find(x => x.id !== skip && x.status === 'confirmed' && x.room_id === room && x.meeting_date === date && x.start_time < b && x.end_time > a);
  const clashText = b => `"${b.title}" oleh ${user(b.user_id).full_name} (${hhmm(b.start_time)} - ${hhmm(b.end_time)})`;
  function dates(first, rule, until) {
    if (!rule || rule === 'none') return [first];
    const out = [], [, , day] = first.split('-').map(Number);
    if (!until || until < first) return null;
    for (let i = 0; i <= 90 && out.length < 24; i++) {
      const d = addDays(first, i);
      if (d > until) break;
      const dow = new Date(d + 'T00:00:00').getDay();
      if (rule === 'daily' || (rule === 'weekdays' && dow > 0 && dow < 6) || (rule === 'weekly' && i % 7 === 0) || (rule === 'monthly' && Number(d.slice(8)) === day)) out.push(d);
    }
    return out;
  }
  function readForm(f) {
    const g = k => String(f.get(k) || '').trim();
    return { room: Number(g('room_id')), date: g('meeting_date'), a: hhmm(g('start_time')) + ':00', b: hhmm(g('end_time')) + ':00', title: g('title'), agenda: g('agenda'), bring: g('things_to_bring') || null, people: [...new Set(f.getAll('participants[]').map(Number))], rule: g('recurrence_type'), until: g('recurrence_until') };
  }
  function invalid(v, old) {
    if (!v.room || !v.title || !v.date || v.a.length < 8 || v.b.length < 8) return 'Mohon lengkapi semua kolom wajib.';
    if (v.b <= v.a) return 'Jam selesai rapat harus lebih besar dari jam mulai.';
    const same = old && old.meeting_date === v.date && old.start_time === v.a;
    if (!same && `${v.date} ${v.a}` < stamp()) return 'Tidak dapat membuat jadwal rapat pada waktu yang sudah lewat dari sekarang.';
    if ((!v.rule || v.rule === 'none') && v.date > addDays(iso(new Date()), 7)) return 'Booking maksimal 7 hari ke depan.';
    return null;
  }
  const taskView = t => {
    const b = view(by(DB.bookings, t.booking_id)), a = user(t.assigned_to);
    return { ...t, booking_code: b.booking_code, meeting_title: b.title, meeting_date: b.meeting_date, start_time: b.start_time, end_time: b.end_time, room_name: b.room_name, color_code: b.color_code, creator_name: user(t.created_by).full_name, assignee_name: a.full_name, assignee_dept: a.dept, assignee_position: a.pos };
  };
  const bookingTasks = id => DB.tasks.filter(t => t.booking_id === id).map(taskView);
  const mine = () => DB.notifs.filter(n => n.user_id === me);
  const unread = () => mine().filter(n => !n.is_read).length;
  const ok = (message, more) => ({ code: 200, body: { status: 'success', success: true, message, ...more } });
  const fail = (code, message) => ({ code, body: { status: 'error', success: false, message } });

  function live(branch) {
    const n = time(), rooms = D.rooms.filter(r => !branch || r.branch_id === branch);
    const tag = o => { if (branch) { o = { ...o }; delete o.branch_name; } return o; };
    const today = DB.bookings.filter(b => b.meeting_date === iso(new Date()) && b.status !== 'cancelled' && rooms.some(r => r.id === b.room_id)).sort((x, y) => x.start_time.localeCompare(y.start_time)).map(b => tag(view(b)));
    const status = rooms.map(r => {
      const list = today.filter(b => b.room_id === r.id && b.status === 'confirmed');
      const cur = list.find(b => b.start_time <= n && b.end_time >= n) || null;
      return { room: tag({ ...r, branch_name: by(D.branches, r.branch_id).name }), is_occupied: !!cur, current_meeting: cur, next_meeting: list.find(b => b.start_time > n) || null };
    });
    const used = status.filter(s => s.is_occupied).length;
    return { server_time: n, rooms, today_meetings: today, count_today_meetings: today.length, rooms_status: status, occupied_rooms_count: used, total_active_rooms: rooms.length, available_rooms_count: rooms.length - used };
  }

  function meetingList(all, q) {
    const get = k => q.get(k) || '', base = DB.bookings.filter(b => all || joined(b)).map(view);
    const counts = { all: base.length, cancelled: 0, completed: 0, pending_minutes: 0, upcoming: 0 };
    base.forEach(b => { counts[b.timing_state === 'ongoing' ? 'upcoming' : b.timing_state]++; });
    const timing = get('timing') || 'all', who = get('role') || 'all', room = get('room') || 'all', text = get('search[value]').toLowerCase();
    let rows = base.filter(b => (timing === 'all' || timing === (b.timing_state === 'ongoing' ? 'upcoming' : b.timing_state)) && (who === 'all' || b.user_role === who) && (room === 'all' || b.room_name === room)
      && (!text || [b.booking_code, b.title, b.agenda, b.room_name, b.branch_name, b.host_name].join(' ').toLowerCase().includes(text)));
    const rank = b => ({ ongoing: 0, pending_minutes: 1, upcoming: 2 }[b.timing_state] ?? 3), when = b => b.meeting_date + b.start_time;
    rows.sort((x, y) => rank(x) - rank(y) || (rank(x) === 3 ? when(y).localeCompare(when(x)) : when(x).localeCompare(when(y))));
    const col = q.get('order[0][column]');
    if (col !== null) {
      const key = ['meeting_date', 'start_time', 'room_name', 'title', 'user_role', 'status'][col], dir = get('order[0][dir]') === 'desc' ? -1 : 1;
      if (key) rows.sort((x, y) => dir * String(x[key]).localeCompare(String(y[key])));
    }
    const start = Number(get('start')) || 0, len = Number(get('length')) || 10;
    return { status: 'success', draw: Number(get('draw')) || 0, recordsTotal: base.length, recordsFiltered: rows.length, counts, rooms: [...new Set(base.map(b => b.room_name))].sort(), can_print: false, data: rows.slice(start, start + len) };
  }

  // ---------- Pengganti endpoint ----------
  const routes = {
    'dashboard/events': q => {
      const from = q.get('start').slice(0, 10), to = q.get('end').slice(0, 10), room = Number(q.get('room_id')), branch = Number(q.get('branch_id'));
      return { code: 200, body: DB.bookings.filter(b => b.status !== 'cancelled' && b.meeting_date >= from && b.meeting_date <= to).map(view).filter(b => (!room || b.room_id === room) && (!branch || b.branch_id === branch)).map(b => {
        const done = b.status === 'completed', c = done ? '#64748b' : b.color_code;
        return { id: b.id, title: (done ? '✓ ' : '') + b.title, start: `${b.meeting_date}T${b.start_time}`, end: `${b.meeting_date}T${b.end_time}`, backgroundColor: c, borderColor: done ? '#475569' : c, textColor: '#ffffff',
          extendedProps: { status: b.status, booking_code: b.booking_code, room_name: b.room_name, branch_name: branch ? '' : b.branch_name, host_name: b.host_name, department: '', agenda: b.agenda, start_time: hhmm(b.start_time), end_time: hhmm(b.end_time), date: b.meeting_date, is_recurring: !!b.recurrence_group_id, recurrence_rule: b.recurrence_rule } };
      }) };
    },
    'dashboard/realtime-status': q => ({ code: 200, body: { status: 'success', data: live(Number(q.get('branch_id'))) } }),
    'dashboard/detail': (q, f, id) => {
      const b = by(DB.bookings, id);
      if (!b) return fail(404, 'Rapat tidak ditemukan.');
      const see = joined(b) || isAdmin, v = view(b);
      const people = b.people.map((u, i) => ({ id: b.id * 100 + i, user_id: u, status: 'invited', full_name: user(u).full_name, department: user(u).dept, department_name: user(u).dept, position_name: user(u).pos }));
      return { code: 200, body: { status: 'success', data: { ...v, participants: see ? people : [], tasks: see ? bookingTasks(b.id) : [], notulensi: see ? b.notulensi : null, can_view_private: see } } };
    },
    'dashboard/check_slot': (q, f) => {
      const v = readForm(f), skip = Number(f.get('exclude_id')) || 0;
      if (!v.room || !v.date || v.a.length < 8 || v.b.length < 8) return { code: 200, body: { has_conflict: false, message: 'Lengkapi ruangan, tanggal, dan jam.' } };
      if (v.b <= v.a) return { code: 200, body: { has_conflict: true, message: 'Jam selesai rapat harus lebih besar dari jam mulai.' } };
      for (const d of dates(v.date, v.rule, v.until) || [v.date]) {
        const c = clash(v.room, d, v.a, v.b, skip);
        if (c) return { code: 200, body: { has_conflict: true, conflicts: [], message: `Jadwal bentrok${d !== v.date ? ' pada ' + d : ''} dengan ${clashText(c)}.` } };
      }
      return { code: 200, body: { has_conflict: false, conflicts: [], message: 'Ruangan tersedia pada slot waktu tersebut.' } };
    },
    'dashboard/book': (q, f) => {
      const v = readForm(f), bad = invalid(v);
      if (bad) return fail(409, bad);
      const list = dates(v.date, v.rule, v.until), rec = v.rule && v.rule !== 'none';
      if (!list || !list.length) return fail(409, 'Isi tanggal akhir pengulangan yang benar.');
      for (const d of list) { const c = clash(v.room, d, v.a, v.b); if (c) return fail(409, `Pemesanan gagal: slot waktu bentrok${rec ? ' pada ' + d : ''} dengan ${clashText(c)}.`); }
      const file = f.get('attachment_file'), group = rec ? 'REC-' + code(v.date).slice(3) : null, made = [];
      list.forEach(d => {
        const b = { id: DB.next++, booking_code: code(d), room_id: v.room, user_id: me, title: v.title, agenda: v.agenda, meeting_date: d, start_time: v.a, end_time: v.b, status: 'confirmed', cancel_reason: null, cancelled_at: null, notulensi: null, notulensi_submitted_at: null, notulensi_submitted_by: null, things_to_bring: v.bring, attachment_file: file && file.name ? file.name : null, attachment_name: file && file.name ? file.name : null, recurrence_group_id: group, recurrence_rule: rec ? v.rule : null, people: v.people.filter(u => u !== me) };
        DB.bookings.push(b); made.push(b);
      });
      notify(made[0].people, 'meeting_invite', made[0]);
      return { code: 201, body: { success: true, booking_id: made[0].id, booking_code: made[0].booking_code, message: rec ? `Berhasil menjadwalkan ${made.length} sesi rapat rutin.` : 'Pemesanan ruang rapat berhasil dikonfirmasi!' } };
    },
    'dashboard/update-booking': (q, f) => {
      const b = by(DB.bookings, f.get('booking_id')), v = readForm(f);
      if (!b || !view(b).can_edit) return fail(409, 'Rapat yang sudah selesai atau dibatalkan tidak dapat diubah jadwalnya.');
      const bad = invalid({ ...v, rule: 'none' }, b), c = !bad && clash(v.room, v.date, v.a, v.b, b.id);
      if (bad) return fail(409, bad);
      if (c) return fail(409, `Pemesanan gagal: slot waktu bentrok dengan ${clashText(c)}.`);
      const fresh = v.people.filter(u => u !== b.user_id), added = fresh.filter(u => !b.people.includes(u)), kept = fresh.filter(u => b.people.includes(u));
      if (b.room_id !== v.room || b.meeting_date !== v.date || b.start_time !== v.a) b.checked_in_at = null;
      Object.assign(b, { room_id: v.room, title: v.title, agenda: v.agenda, things_to_bring: v.bring, meeting_date: v.date, start_time: v.a, end_time: v.b, people: fresh });
      const file = f.get('attachment_file');
      if (f.get('remove_attachment') === '1') b.attachment_file = b.attachment_name = null;
      if (file && file.name) b.attachment_file = b.attachment_name = file.name;
      notify(added, 'meeting_invite', b); notify(kept, 'meeting_updated', b);
      return ok('Jadwal dan detail rapat berhasil diperbarui.');
    },
    finish: (q, f) => {
      const b = by(DB.bookings, f.get('booking_id'));
      if (!b || !manage(b)) return fail(400, 'Hanya penyelenggara atau admin yang dapat menyelesaikan rapat.');
      const st = state(b);
      if (st !== 'ongoing' && st !== 'pending_minutes') return fail(400, 'Rapat belum dimulai atau sudah selesai.');
      if (st === 'ongoing') b.end_time = time();
      b.status = 'completed';
      return ok('Rapat selesai. Ruangan sudah bisa dipakai kembali.');
    },
    minutes: (q, f) => {
      const b = by(DB.bookings, f.get('booking_id')), text = String(f.get('notulensi') || '').trim();
      if (!b || !manage(b)) return fail(400, 'Hanya penyelenggara atau admin yang dapat mengisi notulensi.');
      if (b.status === 'cancelled') return fail(400, 'Rapat ini sudah dibatalkan.');
      if (text.length < 5) return fail(400, 'Isi notulensi rapat wajib diisi (minimal 5 karakter).');
      const st = state(b);
      if (st === 'upcoming') return fail(400, 'Rapat belum berlangsung.');
      if (st === 'ongoing') b.end_time = time();
      Object.assign(b, { status: 'completed', notulensi: text, notulensi_submitted_at: stamp(), notulensi_submitted_by: me });
      notify([...b.people, b.user_id].filter(u => u !== me), 'notulensi_published', b);
      return ok('Notulensi berhasil disimpan!');
    },
    'my-bookings/get_data': q => ({ code: 200, body: meetingList(false, q) }),
    'all-meetings/get_data': q => ({ code: 200, body: meetingList(true, q) }),
    'my-bookings/cancel': (q, f) => {
      const b = by(DB.bookings, f.get('booking_id')), reason = String(f.get('reason') || '').trim();
      if (!b || !manage(b)) return fail(400, 'Anda tidak berhak membatalkan rapat ini.');
      if (state(b) !== 'upcoming') return fail(400, 'Rapat yang sudah dimulai, selesai, atau dibatalkan tidak dapat dibatalkan.');
      const list = f.get('cancel_series') === '1' && b.recurrence_group_id ? DB.bookings.filter(x => x.recurrence_group_id === b.recurrence_group_id && state(x) === 'upcoming') : [b];
      list.forEach(x => Object.assign(x, { status: 'cancelled', cancel_reason: reason || null, cancelled_at: stamp() }));
      notify(b.people.concat(b.user_id).filter(u => u !== me), 'meeting_cancelled', b, { reason });
      return ok(list.length > 1 ? `${list.length} jadwal rapat rutin mendatang berhasil dibatalkan.` : 'Rapat dibatalkan');
    },
    'my-bookings/check-in': (q, f) => {
      const b = by(DB.bookings, f.get('booking_id'));
      if (!b) return fail(400, 'Rapat tidak ditemukan.');
      if (!joined(b) && !isAdmin) return fail(400, 'Hanya penyelenggara atau peserta rapat yang dapat check-in.');
      if (!checkIn(b).can_check_in) return fail(400, 'Check-in belum dibuka, sudah dilakukan, atau rapat sudah ditutup.');
      b.checked_in_at = stamp();
      return ok('Check-in berhasil. Ruangan tetap untuk rapat Anda.');
    },
    'tasks/my-tasks': () => {
      const list = DB.tasks.filter(t => t.assigned_to === me).map(taskView), n = s => list.filter(t => t.status === s).length;
      const rank = { in_progress: 0, pending: 1, completed: 2 };
      list.sort((x, y) => rank[x.status] - rank[y.status] || String(x.due_date).localeCompare(String(y.due_date)));
      return ok('', { counts: { total: list.length, pending: n('pending'), in_progress: n('in_progress'), completed: n('completed') }, data: list });
    },
    'tasks/by-booking': (q, f, id) => {
      const b = by(DB.bookings, id);
      if (!b || !(joined(b) || isAdmin)) return fail(403, 'Tugas hanya dapat dilihat oleh peserta rapat.');
      const v = view(b), order = [b.user_id, ...b.people, ...D.users.map(u => u.id)].filter((x, i, a) => a.indexOf(x) === i);
      return ok('', { booking: { id: b.id, title: b.title, meeting_date: b.meeting_date, room_name: v.room_name, host_name: v.host_name }, can_manage: manage(b), assignees: order.map(u => ({ id: u, full_name: user(u).full_name + (u === b.user_id ? ' (Host)' : ''), department: user(u).dept })), tasks: bookingTasks(b.id) });
    },
    'tasks/store': (q, f) => {
      const b = by(DB.bookings, f.get('booking_id')), title = String(f.get('title') || '').trim(), who = Number(f.get('assigned_to')), due = String(f.get('due_date') || '');
      if (!b || !(joined(b) || isAdmin)) return fail(403, 'Anda tidak terdaftar pada rapat ini.');
      if (!title || !by(D.users, who)) return fail(422, 'Judul dan penanggung jawab wajib diisi.');
      const t = { id: DB.next++, booking_id: b.id, assigned_to: who, title: title.slice(0, 255), description: String(f.get('description') || '').trim(), due_date: due || null, status: 'pending', created_by: me, completed_at: null, created_at: stamp() };
      DB.tasks.push(t); notifyTask(t);
      return { code: 201, body: { status: 'success', message: 'Tugas berhasil ditambahkan!', data: taskView(t) } };
    },
    'tasks/update-status': (q, f) => {
      const t = by(DB.tasks, f.get('task_id')), st = String(f.get('status'));
      if (!t || !['pending', 'in_progress', 'completed'].includes(st)) return fail(400, 'Status tugas tidak valid.');
      t.status = st; t.completed_at = st === 'completed' ? stamp() : null;
      return ok('Status tugas berhasil diperbarui.', { task: taskView(t) });
    },
    'tasks/delete': (q, f, id) => { DB.tasks = DB.tasks.filter(t => t.id !== Number(id)); return ok('Tugas berhasil dihapus.'); },
    'notifications/unread-count': () => ok('', { count: unread() }),
    'notifications/latest': () => ok('', { items: mine().slice(0, 5), unread_count: unread() }),
    'notifications/mark-read': (q, f, id) => { const n = by(mine(), id); if (n) n.is_read = 1; return ok('', { unread_count: unread() }); },
    'notifications/mark-all-read': () => { mine().forEach(n => { n.is_read = 1; }); return ok('Semua notifikasi ditandai dibaca.', { unread_count: 0 }); },
    'notifications/delete': (q, f, id) => { DB.notifs = DB.notifs.filter(n => n.id !== Number(id)); return ok('Notifikasi dihapus.', { unread_count: unread() }); },
    'display/room': (q, f, id) => {
      const s = live(0).rooms_status.find(r => r.room.id === Number(id)), n = time();
      const up = live(0).today_meetings.filter(b => b.room_id === Number(id) && b.status === 'confirmed' && b.start_time > n);
      return ok('', { server_time: n, server_date: iso(new Date()), is_occupied: s.is_occupied, current_meeting: s.current_meeting, next_meeting: up[0] || null, upcoming: up });
    }
  };
  routes['dashboard/finish-early'] = routes['my-bookings/finish'] = routes.finish;
  routes['dashboard/submit-notulensi'] = routes['my-bookings/submit-notulensi'] = routes.minutes;
  const pattern = new RegExp('(?:^|/)(' + Object.keys(routes).filter(k => k.includes('/')).sort((a, b) => b.length - a.length).join('|') + ')(?:/(\\d+))?(?:/status)?/?$');

  function answer(url, body) {
    const [path, search] = String(url).split('#')[0].split('?'), m = path.match(pattern);
    if (!m) return null;
    load();
    const form = body instanceof FormData || body instanceof URLSearchParams ? body : new URLSearchParams(body || '');
    const res = routes[m[1]](new URLSearchParams(search || ''), form, m[2]);
    save();
    return res;
  }
  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const res = answer(typeof input === 'string' ? input : input.url, init && init.body);
    if (!res) return realFetch(input, init);
    return new Promise(done => setTimeout(() => done(new Response(JSON.stringify(res.body), { status: res.code, headers: { 'Content-Type': 'application/json' } })), 120));
  };

  // ---------- Bagian yang di aplikasi asli digambar oleh server ----------
  const $ = (s, el) => (el || document).querySelector(s), $$ = (s, el) => [...(el || document).querySelectorAll(s)];
  const pages = {
    dashboard() {
      const n = Number(DEMO.branch), rooms = D.rooms.filter(r => !n || r.branch_id === n);
      $('#dashboardBranchFilter').value = DEMO.branch;
      $('#roomFilterSelect').innerHTML = `<option value="">Semua Ruangan (${rooms.length} ruangan)</option>` + rooms.map(r => `<option value="${r.id}">${esc(r.name)} (${esc(r.floor)})</option>`).join('');
      const strip = $('.room-quick-filter-strip');
      $$('button', strip).slice(1).forEach(b => b.remove());
      strip.insertAdjacentHTML('beforeend', rooms.map(r => `<button type="button" class="btn-filter-room" data-room-id="${r.id}" onclick="filterByRoom('${r.id}')"><span class="room-color-dot" style="background-color:${r.color_code}"></span><span>${esc(r.name)}</span></button>`).join(''));
      const date = $('#bookDate'); date.min = date.value = DEMO.today;
      $('#demoToday').textContent = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      $('#demoMine').textContent = DB.bookings.filter(b => b.meeting_date === DEMO.today && b.status !== 'cancelled' && joined(b)).length;
      const open = DB.bookings.filter(b => isHost(b) && state(b) === 'pending_minutes'), tpl = $('#demoUnclosed');
      const nudge = $('#bookingUnclosedNudge');
      if (!open.length) { if (nudge) nudge.remove(); } else {
        tpl.after(tpl.content.cloneNode(true));
        const item = $('[data-unclosed-id]'), row = item.outerHTML;
        item.parentElement.innerHTML = open.slice(0, 3).map(b => row.replace(/%ID%/g, b.id).replace('%TITLE%', () => esc(b.title)).replace('%INFO%', () => esc(`${b.meeting_date} • ${hhmm(b.start_time)} - ${hhmm(b.end_time)} WIB • ${view(b).room_name}`))).join('');
        $('#unclosedBannerTitle').textContent = `Anda memiliki ${open.length} rapat selesai yang belum ditutup`;
      }
      window.fetchRealtimeDashboard();
    },
    inbox() {
      const f = query.get('filter') || 'all';
      $$('.inbox-nav-tabs a').forEach(a => {
        a.classList.toggle('active', (new URLSearchParams(a.getAttribute('href').split('?')[1] || '').get('filter') || 'all') === f);
        $$('.badge', a).forEach(x => x.remove());
        if (a.href.includes('unread') && unread()) a.insertAdjacentHTML('beforeend', `<span class="badge bg-danger rounded-pill px-2" style="font-size:.65rem">${unread()}</span>`);
      });
      const list = mine().filter(n => f === 'all' || (f === 'unread' ? !n.is_read : n.type === f)), box = $('#demoInbox');
      const kind = { meeting_invite: ['#E66239', 'Undangan Rapat', 'primary', 'calendar-event', 'Lihat Jadwal Rapat'], meeting_updated: ['#0284c7', 'Jadwal Diubah', 'info', 'calendar-time', 'Lihat Jadwal Rapat'], meeting_reminder: ['#d97706', 'Pengingat', 'warning', 'bell-ringing', 'Buka & Tutup Rapat'], task_assigned: ['#f59e0b', 'Tugas Baru', 'warning', 'checkbox', 'Lihat Rapat'], notulensi_published: ['#10b981', 'Notulensi Terbit', 'success', 'file-text', 'Baca Notulensi'], meeting_cancelled: ['#ef4444', 'Dibatalkan', 'danger', 'calendar-cancel', 'Buka Kalender'] };
      if (!list.length) { box.innerHTML = '<div class="card border-0 shadow-sm py-5 text-center"><div class="card-body"><i class="ti ti-mail-opened fs-1 text-secondary opacity-50"></i><h5 class="fw-bold text-dark mt-3 mb-1">Tidak ada notifikasi</h5><p class="text-secondary small mb-0">Undangan rapat dan tugas baru akan muncul di sini.</p></div></div>'; return; }
      box.innerHTML = '<div class="d-flex flex-column gap-3" id="inboxCardContainer">' + list.map(n => {
        const [color, label, tone, icon, action] = kind[n.type], m = n.metadata, isNew = !n.is_read, open = n.type === 'meeting_cancelled' ? './dashboard.html' : `./dashboard.html?booking_id=${n.type === 'task_assigned' ? m.booking_id : n.reference_id}`;
        const chip = (i, t) => `<span class="badge bg-light text-secondary border px-2 py-1 fw-normal" style="font-size:.75rem"><i class="ti ti-${i} text-primary"></i> ${esc(t)}</span>`;
        return `<div class="card shadow-sm notif-card ${isNew ? 'notif-card-unread' : ''} overflow-hidden" id="notif-card-${n.id}" style="border-left:4px solid ${isNew ? color : 'transparent'} !important"><div class="card-body p-3 p-md-4"><div class="d-flex align-items-start gap-3">
          <div class="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 bg-${tone}-subtle text-${tone} mt-1" style="width:44px;height:44px;font-size:1.25rem"><i class="ti ti-${icon}"></i></div>
          <div class="flex-grow-1 min-w-0"><div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2"><span class="badge bg-${tone}-subtle text-${tone} border border-${tone}-subtle rounded-pill px-2 py-1" style="font-size:.72rem">${label}</span>
          <span class="d-flex align-items-center gap-2 ms-auto text-muted" style="font-size:.75rem">${nice(n.created_at)}, ${n.created_at.slice(11, 16)}<button type="button" class="btn btn-sm btn-light text-muted p-0 rounded-circle btn-delete-notif" data-id="${n.id}" title="Hapus" aria-label="Hapus notifikasi" style="width:28px;height:28px"><i class="ti ti-trash fs-6"></i></button></span></div>
          <h5 class="fs-6 fw-bold ${isNew ? 'text-dark' : 'text-secondary'} mb-1">${esc(n.title)}</h5><p class="text-secondary small mb-3">${esc(n.message)}</p>
          <div class="d-flex flex-wrap gap-2 mb-3">${m.room_name ? chip('building', m.room_name) : ''}${m.meeting_date ? chip('calendar', `${nice(m.meeting_date)} (${m.start_time} - ${m.end_time})`) : ''}${m.due_date ? chip('alert-circle', 'Tenggat: ' + nice(m.due_date)) : ''}</div>
          <div class="d-flex flex-wrap align-items-center gap-2 pt-2 border-top border-light">${n.type === 'task_assigned' && by(DB.tasks, m.task_id)?.status !== 'completed' ? `<button type="button" class="btn btn-sm btn-primary rounded-pill px-3 btn-finish-task" data-task-id="${m.task_id}" data-notif-id="${n.id}"><i class="ti ti-check"></i> Tandai Selesai</button>` : ''}
          <a href="${open}" class="btn btn-sm ${n.type === 'task_assigned' ? 'btn-light border' : 'btn-primary'} rounded-pill px-3 btn-open-meeting" data-id="${n.id}"><i class="ti ti-calendar"></i> ${action}</a>
          ${isNew ? `<button type="button" class="btn btn-sm btn-light text-secondary border btn-mark-read ms-auto rounded-pill px-3" data-id="${n.id}"><i class="ti ti-eye"></i> Tandai dibaca</button>` : ''}</div></div></div></div></div>`;
      }).join('') + '</div>';
    },
    kiosk() {
      const s = live(0).rooms_status;
      s.forEach(({ room, is_occupied, current_meeting: m }) => {
        const card = $(`.room-card[data-room-id="${room.id}"]`), badge = $('.room-status-badge', card);
        badge.className = 'room-status-badge ' + (is_occupied ? 'occupied' : 'available');
        badge.innerHTML = `<span class="pulse-dot-sm"></span> ${is_occupied ? 'Sedang Digunakan' : 'Kosong'}`;
        if (m) $('.room-card-header', card).insertAdjacentHTML('afterend', `<div class="active-meeting-box"><div class="active-meeting-title" title="${esc(m.title)}"><i class="ti ti-calendar-event me-1"></i> ${esc(m.title)}</div><div class="active-meeting-time">${hhmm(m.start_time)} - ${hhmm(m.end_time)} WIB</div></div>`);
      });
      const n = $$('.stat-count'), used = s.filter(x => x.is_occupied).length;
      [s.length, s.length - used, used].forEach((v, i) => { n[i].textContent = v; });
    },
    room() {
      const r = by(D.rooms, DEMO.roomId), b = by(D.branches, r.branch_id);
      document.title = `${r.name} - Layar Kiosk`;
      $('.room-name').textContent = r.name;
      $('.room-sub').textContent = `${b.name} • ${r.floor} • Kapasitas ${r.capacity} orang`;
      $('.room-color-pill').style.backgroundColor = r.color_code;
    }
  };

  function bar() {
    const kiosk = place === 'layar', el = document.createElement('div');
    el.id = 'demoBar';
    el.innerHTML = `<span><b>Mode demo</b><span class="long"> Data hanya tersimpan di browser ini.</span></span><span class="acts">${kiosk ? '<a href="../admin/dashboard.html">Buka portal</a>' : `<a href="../${isAdmin ? 'karyawan' : 'admin'}/dashboard.html">Jadi ${isAdmin ? 'karyawan' : 'admin'}</a><a href="../layar/index.html">Kiosk</a>`}<button type="button">Ulangi</button><a class="buy" href="../../index.html#pesan">Pesan</a></span>`;
    $('button', el).addEventListener('click', () => { try { localStorage.removeItem(KEY); } catch (e) { /* abaikan */ } memory = null; location.href = location.pathname + (kiosk ? location.search : ''); });
    document.body.append(el);
  }

  window.DEMO = {
    get today() { return iso(new Date()); },
    time,
    branch: query.has('branch_id') ? (query.get('branch_id') === 'all' ? '' : String(Number(query.get('branch_id')) || '')) : '1',
    roomId: by(D.rooms, query.get('id')) ? Number(query.get('id')) : 1,
    // DataTables memakai XMLHttpRequest lewat jQuery, bukan fetch
    jq() {
      jQuery.ajaxTransport('+*', o => pattern.test(o.url.split('?')[0]) ? {
        send(h, done) { const r = answer(o.url, o.data); setTimeout(() => done(r.code, 'OK', { text: JSON.stringify(r.body) }, 'Content-Type: application/json'), 120); }, abort() {}
      } : undefined);
    }
  };
  load();
  document.addEventListener('DOMContentLoaded', () => { const p = document.documentElement.dataset.demo; if (pages[p]) pages[p](); bar(); });
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href*="#demo-locked"]');
    if (!a) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const text = 'Bagian ini tersedia di versi lengkap. Hubungi kami untuk melihatnya langsung.';
    if (window.Swal) Swal.fire({ icon: 'info', title: 'Tidak ada di demo', text, confirmButtonColor: '#c74a20' }); else alert(text);
  }, true);
})();
