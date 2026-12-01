'use strict';
const $ = id => document.getElementById(id), E = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const db = getClient(); let data = cloneContent(), demo = false, dirty = false, tab = 'settings', edit = -1, baseVersion = null, busy = false, formDirty = false;
const schemas = { settings: [['name', 'Brand name'], ['artist', 'Artist name'], ['email', 'Booking email', 'email'], ['whatsapp', 'WhatsApp number (country code + number; digits only)', 'tel'], ['location', 'Service area / city'], ['instagram', 'Mehndi Fever Instagram URL', 'url'], ['youtube', 'YouTube channel URL', 'url'], ['facebook', 'Facebook URL', 'url'], ['personalInstagram', 'Personal Instagram URL', 'url'], ['heroTitle', 'Hero heading'], ['heroText', 'Hero introduction', 'textarea'], ['heroImage', 'Hero image', 'image'], ['aboutImage', 'Artist portrait', 'image'], ['about', 'About the artist', 'textarea'], ['classImage', 'Class image', 'image'], ['classText', 'Class information, schedule and registration details', 'textarea']], gallery: [['title', 'Artwork title'], ['category', 'Category', 'category'], ['image', 'Artwork image', 'image'], ['description', 'Description', 'textarea']], media: [['title', 'Video title'], ['url', 'Instagram reference or YouTube video / Shorts URL (optional with upload)', 'url'], ['video', 'Original Reel video (MP4 / WebM)', 'video'], ['thumbnail', 'Cover thumbnail (upload an image)', 'image']], services: [['title', 'Service name'], ['description', 'Description', 'textarea'], ['image', 'Optional image', 'image']], packages: [['title', 'Package name'], ['price', 'Price or custom quote'], ['description', 'Package details', 'textarea']], testimonials: [['name', 'Customer name (with permission)'], ['occasion', 'Occasion'], ['rating', 'Rating (1–5, optional)', 'rating'], ['quote', 'Genuine customer review', 'textarea']], faqs: [['question', 'Question'], ['answer', 'Answer', 'textarea']] };
const names = { settings: 'Business & branding', gallery: 'Gallery', media: 'Reels & videos', services: 'Services', packages: 'Packages', testimonials: 'Testimonials', faqs: 'FAQs' };
function status(message, error = false) { $('admin-status').textContent = message; $('admin-status').className = 'admin-status ' + (error ? 'error' : 'ok'); }
function setBusy(v) { busy = v; $('publish').disabled = v || demo; $('reload').disabled = v; $('logout').disabled = v; }
function mark() { dirty = true; status('Draft updated. Publish to make changes live.'); }
function show(id) { for (const k of ['setup', 'login', 'dashboard']) $(k).hidden = k !== id; }
function mayLeave() { return !formDirty || confirm('Discard unsaved changes to this entry?'); }
function display() { show('dashboard'); $('mode').textContent = demo ? 'Demo mode • changes stay in this tab' : 'Authenticated admin • changes publish to the website'; $('publish').disabled = demo; $('logout').textContent = demo ? 'Exit demo' : 'Sign out'; renderTabs(); renderEditor(); }
async function loadContent() { const { data: row, error } = await db.from('site_content').select('content,version').eq('id', 1).single(); if (error) throw error; baseVersion = row.version; data = row.content ? normalizeContent(row.content) : cloneContent(); dirty = false; formDirty = false; edit = -1; }
async function authorize() { const { data: allowed, error } = await db.rpc('is_site_admin'); if (error) throw error; if (allowed !== true) { await db.auth.signOut(); throw Error('This account is not authorized to edit the site.'); } await loadContent(); display(); status('Signed in.'); }
function renderTabs() { const t = $('tabs'); t.replaceChildren(); for (const key of Object.keys(names)) { const b = E('button', 'btn btn-outline', names[key]); b.type = 'button'; b.setAttribute('aria-pressed', String(tab === key)); b.onclick = () => { if (busy || !mayLeave()) return; tab = key; edit = -1; formDirty = false; renderTabs(); renderEditor(); }; t.append(b); } }
function action(label, callback) { const b = E('button', 'btn btn-outline', label); b.type = 'button'; b.onclick = () => { if (!busy) callback(); }; return b; }
function buildField(field, value, form) { const [key, label, type] = field; const l = E('label', '', label); let input; if (type === 'textarea') { input = E('textarea'); input.rows = 4; } else if (type === 'category') { input = E('select'); CATEGORIES.forEach(v => input.add(new Option(v, v))); } else if (type === 'rating') { input = E('select'); input.add(new Option('No rating', ''));[1, 2, 3, 4, 5].forEach(v => input.add(new Option(String(v), String(v)))); } else { input = E('input'); input.type = ['image', 'video'].includes(type) ? 'text' : type || 'text'; } input.name = key; input.value = value ?? (type === 'category' ? 'Uncategorized' : ''); input.maxLength = type === 'textarea' ? 5000 : 2000; input.required = tab === 'settings' ? ['name', 'artist', 'email', 'heroTitle'].includes(key) : ['title', 'name', 'question', 'answer', 'quote'].includes(key) || (tab === 'gallery' && key === 'image'); l.append(input); if (type === 'image') { input.placeholder = 'Image URL or img/filename.jpg'; const preview = E('div', 'photo admin-preview'); const update = () => { preview.replaceChildren(); if (input.value) preview.append(makeImage(input.value, label)); }; input.addEventListener('change', update); update(); const file = E('input'); file.type = 'file'; file.accept = 'image/jpeg,image/png,image/webp,image/avif'; file.disabled = demo; const upload = E('button', 'btn btn-outline', 'Upload image'); upload.type = 'button'; upload.disabled = demo; const note = E('span', 'small muted', demo ? 'File upload requires a configured backend.' : 'JPEG, PNG, WebP or AVIF • up to 8 MB'); upload.onclick = async () => { if (!file.files[0] || busy) return status('Select an image file first.', true); const f = file.files[0]; if (f.size > 8 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(f.type)) return status('Choose a supported image under 8 MB.', true); const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' }[f.type]; const path = crypto.randomUUID() + '.' + ext; setBusy(true); upload.disabled = true; try { const { error } = await db.storage.from('artwork').upload(path, f, { contentType: f.type, upsert: false }); if (error) throw error; input.value = db.storage.from('artwork').getPublicUrl(path).data.publicUrl; update(); formDirty = true; status('Image uploaded. Save this entry, then publish.'); } catch (e) { status(e.message, true); } finally { setBusy(false); upload.disabled = false; } }; l.append(preview, file, upload, note); } if (type === 'video') addVideoUpload(l, input, form); form.append(l); }
function validate(v) { if (tab === 'settings') { if (v.whatsapp) { v.whatsapp = v.whatsapp.replace(/\D/g, ''); if (!/^[1-9]\d{7,14}$/.test(v.whatsapp)) throw Error('Enter WhatsApp with country code, 8–15 digits.'); } for (const key of ['instagram', 'youtube', 'facebook', 'personalInstagram']) if (v[key] && !safeLink(v[key])) throw Error('Invalid social URL.'); } if (tab === 'media') { const m = v.url ? mediaInfo(v.url) : null; if (v.url && !m) throw Error('Paste a valid Instagram or YouTube video link.'); if (m) v.url = m.url; if (v.video && !validUploadedVideo(v.video)) throw Error('Upload an original video using the upload button.'); if (!v.video && m?.kind !== 'YouTube') throw Error('Upload the original Instagram Reel video, or enter a YouTube video link.'); if (v.video && !v.thumbnail) throw Error('Upload a thumbnail image for this original video.'); } for (const [key, , type] of schemas[tab]) if (type === 'image' && v[key] && !(/^img\/[\w.-]+$/i.test(v[key]) || safeLink(v[key]))) throw Error('Use a valid image URL or an original img/ filename.'); return v; }
function entryForm(parent, value) { const form = E('form', 'admin-form'); for (const f of schemas[tab]) buildField(f, value[f[0]], form); const controls = E('div', 'admin-toolbar'); const save = E('button', 'btn btn-primary', tab === 'settings' ? 'Save settings to draft' : 'Save entry to draft'); save.type = 'submit'; controls.append(save); if (tab !== 'settings') controls.append(action('Cancel', () => { if (mayLeave()) { edit = -1; formDirty = false; renderEditor(); } })); form.append(controls); form.addEventListener('input', () => { formDirty = true; }); form.onsubmit = e => { e.preventDefault(); if (busy) return; try { const v = validate(Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()]))); if (tab === 'settings') data.settings = v; else if (edit === -2) data[tab].push(v); else data[tab][edit] = v; edit = -1; formDirty = false; mark(); renderEditor(); } catch (err) { status(err.message, true); } }; parent.append(form); }
function renderEditor() { const p = $('editor'); p.replaceChildren(E('h2', '', names[tab])); if (tab === 'settings') { entryForm(p, data.settings); return; } const desc = { gallery: 'Assign each of the original artworks to its correct category. Add, replace, reorder or remove artwork.', media: 'Upload original Reels and cover images for swipeable in-site playback. YouTube links play in their own embedded player. Instagram links are optional references only. Uploaded files are public.', testimonials: 'Only add genuine customer reviews with permission.', packages: 'Use confirmed prices or a custom quotation.', services: 'Edit the service cards shown on the homepage.', faqs: 'Update booking and preparation answers.' }; p.append(E('p', 'muted', desc[tab])); if (edit !== -1) { entryForm(p, edit === -2 ? {} : data[tab][edit]); return; } p.append(action('＋ Add new', () => { edit = -2; formDirty = false; renderEditor(); })); const list = E('div', 'admin-items'); list.style.marginTop = '16px'; data[tab].forEach((v, i) => { const row = E('div', 'admin-item'); if (v.image || v.thumbnail) { const photo = E('div', 'photo'); photo.append(makeImage(v.image || v.thumbnail, v.title || '')); row.append(photo); } const t = E('div', 'item-text'); t.append(E('strong', '', v.title || v.question || v.name), E('div', 'small muted', v.category || v.price || (v.video ? 'Uploaded video' : v.url) || v.occasion || '')); const up = action('↑', () => { [data[tab][i - 1], data[tab][i]] = [data[tab][i], data[tab][i - 1]]; mark(); renderEditor(); }); up.disabled = i === 0; up.setAttribute('aria-label', 'Move up'); const down = action('↓', () => { [data[tab][i + 1], data[tab][i]] = [data[tab][i], data[tab][i + 1]]; mark(); renderEditor(); }); down.disabled = i === data[tab].length - 1; down.setAttribute('aria-label', 'Move down'); row.append(t, up, down, action('Edit', () => { edit = i; formDirty = false; renderEditor(); }), action('Remove', () => { if (confirm('Remove this entry from the draft?')) { data[tab].splice(i, 1); mark(); renderEditor(); } })); list.append(row); }); if (!list.children.length) list.append(E('p', 'muted', 'No entries yet.')); p.append(list); }
$('demo').onclick = () => { demo = true; data = cloneContent(); dirty = false; tab = 'settings'; edit = -1; display(); status('Demo mode: no live publishing or uploads.'); }; $('login-form').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target); const button = e.target.querySelector('button'); button.disabled = true; try { const { error } = await db.auth.signInWithPassword({ email: f.get('email'), password: f.get('password') }); if (error) throw error; await authorize(); } catch (err) { status(err.message, true); } finally { button.disabled = false; } };
$('publish').onclick = async () => { if (demo || busy) return; if (formDirty) return status('Save the current entry to draft first.', true); if (!dirty) return status('No unpublished changes.'); if (!confirm('Publish all saved draft changes to the public website?')) return; setBusy(true); try { const { data: row, error } = await db.from('site_content').update({ content: data, version: baseVersion + 1 }).eq('id', 1).eq('version', baseVersion).select('version').maybeSingle(); if (error) throw error; if (!row) throw Error('Someone else published first. Reload and reapply your changes.'); baseVersion = row.version; dirty = false; status('Published successfully. Visitors will see the changes on reload.'); } catch (err) { status(err.message, true); } finally { setBusy(false); } };
$('reload').onclick = async () => { if (busy || ((dirty || formDirty) && !confirm('Discard unpublished changes and reload?'))) return; try { if (demo) { data = cloneContent(); dirty = false; formDirty = false; edit = -1; } else { setBusy(true); await loadContent(); } renderEditor(); status('Content reloaded.'); } catch (err) { status(err.message, true); } finally { setBusy(false); } };
$('logout').onclick = async () => { if (busy || ((dirty || formDirty) && !confirm('Discard unpublished changes and sign out?'))) return; try { if (!demo) { const { error } = await db.auth.signOut(); if (error) throw error; } dirty = false; formDirty = false; demo = false; data = cloneContent(); show(db ? 'login' : 'setup'); status('Signed out.'); } catch (err) { status(err.message, true); } };
window.addEventListener('beforeunload', e => { if (dirty || formDirty) { e.preventDefault(); e.returnValue = ''; } }); (async () => { if (!db) { show('setup'); return; } show('login'); try { const { data: { session }, error } = await db.auth.getSession(); if (error) throw error; if (session) await authorize(); } catch (err) { status(err.message, true); } })();

// Separate public video bucket; admin-only insert permissions are installed by the SQL migration.
function validUploadedVideo(value) {
  try { const u = new URL(value), p = new URL(NEHA_CONFIG.supabaseUrl); return u.protocol === 'https:' && u.origin === p.origin && /^\/storage\/v1\/object\/public\/reels\/[a-f0-9-]+\.(mp4|webm)$/i.test(u.pathname); } catch { return false; }
}
function addVideoUpload(label, input, form) {
  input.readOnly = true; input.placeholder = 'Upload a video below';
  const file = E('input'); file.type = 'file'; file.accept = 'video/mp4,video/webm'; file.disabled = demo;
  const upload = E('button', 'btn btn-outline', 'Upload original video'); upload.type = 'button'; upload.disabled = demo;
  const note = E('span', 'small muted', demo ? 'File upload requires a configured backend.' : 'MP4 (H.264 recommended) or WebM • maximum 40 MB. Upload a cover image below.');
  const clear = action('Remove video from entry', () => { input.value = ''; formDirty = true; status('Video reference removed. Save this entry to keep the change.'); });
  upload.onclick = async () => {
    if (busy) return; const f = file.files[0]; if (!f) return status('Select a video file first.', true);
    if (!['video/mp4', 'video/webm'].includes(f.type) || !f.size || f.size > 40 * 1024 * 1024) return status('Choose an MP4 or WebM video under 40 MB.', true);
    setBusy(true); upload.disabled = true;
    try {
      const path = crypto.randomUUID() + (f.type === 'video/mp4' ? '.mp4' : '.webm');
      const { error } = await db.storage.from('reels').upload(path, f, { contentType: f.type, upsert: false }); if (error) throw error;
      input.value = db.storage.from('reels').getPublicUrl(path).data.publicUrl; formDirty = true; status('Video uploaded. Upload its cover image, save entry, then publish.');
    } catch (e) { status(e.message, true); } finally { setBusy(false); upload.disabled = false; }
  };
  label.append(file, upload, clear, note);
}

/* ==========================================
   ADMIN PANEL - FIELD VALIDATION
   Append at the bottom of admin.js
========================================== */

(function () {
  const originalBuildField = buildField;
  const originalEntryForm = entryForm;
  const originalPublish = $('publish').onclick;

  let fieldCounter = 0;

  // Mandatory fields for each section
  const requiredFields = {
    settings: [
      'name',
      'artist',
      'email',
      'whatsapp',
      'heroTitle'
    ],
    gallery: [
      'title',
      'category',
      'image'
    ],
    media: [
      'title'
    ],
    services: [
      'title',
      'description'
    ],
    packages: [
      'title',
      'price',
      'description'
    ],
    testimonials: [
      'name',
      'quote'
    ],
    faqs: [
      'question',
      'answer'
    ],
    login: [
      'email',
      'password'
    ]
  };

  // Friendly validation messages
  const requiredMessages = {
    name: 'Please enter the name.',
    artist: 'Please enter the artist name.',
    email: 'Please enter an email address.',
    password: 'Please enter your password.',
    whatsapp: 'Please enter the WhatsApp number.',
    heroTitle: 'Please enter the hero heading.',
    title: 'Please enter a title.',
    category: 'Please select a category.',
    image: 'Please upload an image or enter its URL.',
    description: 'Please enter a description.',
    price: 'Please enter the price or custom quote.',
    quote: 'Please enter the customer review.',
    question: 'Please enter a question.',
    answer: 'Please enter an answer.',
    thumbnail: 'Please upload a cover thumbnail.'
  };

  const uploadRules = {
    image: {
      bucket: 'artwork',
      limit: 8,
      types: {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'image/avif': 'avif'
      }
    },
    video: {
      bucket: 'reels',
      limit: 40,
      types: {
        'video/mp4': 'mp4',
        'video/webm': 'webm'
      }
    }
  };

  function getFields(form) {
    if (!form.validationFields) {
      form.validationFields = new Map();
    }

    return form.validationFields;
  }

  function validHttpUrl(value) {
    try {
      const url = new URL(value);

      return ['http:', 'https:'].includes(url.protocol)
        && !url.username
        && !url.password;

    } catch {
      return false;
    }
  }

  function fileValidation(file, type) {
    const rule = uploadRules[type];

    if (!file) {
      return `Please select a ${type} file first.`;
    }

    if (!rule.types[file.type]) {
      return type === 'image'
        ? 'Only JPG, PNG, WebP and AVIF images are allowed.'
        : 'Only MP4 and WebM videos are allowed.';
    }

    if (!file.size) {
      return 'The selected file is empty.';
    }

    if (file.size > rule.limit * 1024 * 1024) {
      return `File size must not exceed ${rule.limit} MB.`;
    }

    return '';
  }

  // Display an error directly below a field
  function showFieldError(field, message) {
    field.error.textContent = message || '';
    field.error.hidden = !message;

    field.input.classList.toggle(
      'field-invalid',
      Boolean(message)
    );

    if (message) {
      field.input.setAttribute('aria-invalid', 'true');
    } else {
      field.input.removeAttribute('aria-invalid');
    }
  }

  function showUploadMessage(field, message, type = '') {
    if (!field.feedback) return;

    field.feedback.textContent = message;
    field.feedback.hidden = !message;
    field.feedback.className =
      'upload-feedback ' + type;
  }

  // Add mandatory indicator and error container
  function registerField(form, input, label, key, type, section) {
    const required =
      (requiredFields[section] || []).includes(key);

    input.required = required;

    const marker = E('span', 'required-mark', '*');
    marker.hidden = !required;
    marker.setAttribute('aria-hidden', 'true');

    label.insertBefore(marker, input);

    const error = E('span', 'field-error');
    error.id = 'admin-field-error-' + (++fieldCounter);
    error.hidden = true;
    error.setAttribute('aria-live', 'polite');

    const previousDescription =
      input.getAttribute('aria-describedby') || '';

    input.setAttribute(
      'aria-describedby',
      `${previousDescription} ${error.id}`.trim()
    );

    const field = {
      key,
      type,
      input,
      label,
      marker,
      error,
      required,
      file: null,
      feedback: null
    };

    getFields(form).set(key, field);

    label.append(error);

    return field;
  }

  // Improved image and video upload validation
  function configureUpload(form, field) {
    const file = field.label.querySelector(
      'input[type="file"]'
    );

    const upload = field.label.querySelector(
      'button[type="button"]'
    );

    if (!file || !upload) return;

    field.file = file;

    const feedback = E('span', 'upload-feedback');

    feedback.hidden = true;
    feedback.setAttribute('aria-live', 'polite');

    field.feedback = feedback;
    field.label.append(feedback);

    file.addEventListener('change', () => {
      const selected = file.files[0];

      if (!selected) {
        showUploadMessage(field, '');
        showFieldError(field, '');

        if (form.validationAttempted) {
          checkForm(form);
        }

        return;
      }

      formDirty = true;

      const error = fileValidation(
        selected,
        field.type
      );

      if (error) {
        showFieldError(field, error);
        showUploadMessage(field, error, 'error');
      } else {
        showFieldError(field, '');

        showUploadMessage(
          field,
          `${selected.name} selected. Click Upload to continue.`
        );
      }

      if (form.validationAttempted) {
        checkForm(form);
      }
    });

    upload.onclick = async () => {
      if (busy || demo) return;

      const selected = file.files[0];

      const validationError = fileValidation(
        selected,
        field.type
      );

      if (validationError) {
        showFieldError(field, validationError);
        status(validationError, true);
        return;
      }

      const rule = uploadRules[field.type];
      const extension = rule.types[selected.type];

      setBusy(true);

      upload.disabled = true;
      file.disabled = true;

      const oldText = upload.textContent;
      upload.textContent = 'Uploading...';

      showFieldError(field, '');
      showUploadMessage(field, 'Uploading file...');

      try {
        const path =
          crypto.randomUUID() + '.' + extension;

        const { error } = await db.storage
          .from(rule.bucket)
          .upload(path, selected, {
            contentType: selected.type,
            upsert: false
          });

        if (error) throw error;

        const result = db.storage
          .from(rule.bucket)
          .getPublicUrl(path);

        field.input.value = result.data.publicUrl;

        // Clear the pending file after upload
        file.value = '';

        // Refresh the existing image preview
        field.input.dispatchEvent(
          new Event('change', { bubbles: true })
        );

        formDirty = true;

        showFieldError(field, '');

        showUploadMessage(
          field,
          `${field.type === 'image' ? 'Image' : 'Video'} uploaded successfully.`,
          'success'
        );

        status(
          'Upload successful. Save the entry to draft, then publish.'
        );

        if (form.validationAttempted) {
          checkForm(form);
        } else {
          updateRequiredIndicators(form);
        }

      } catch (error) {
        const message =
          'Upload failed: ' +
          (error.message || 'Please try again.');

        showFieldError(field, message);
        showUploadMessage(field, message, 'error');
        status(message, true);

      } finally {
        setBusy(false);

        upload.disabled = demo;
        file.disabled = demo;
        upload.textContent = oldText;
      }
    };

    // Handle the existing Remove video button
    if (field.type === 'video') {
      const removeButton = Array.from(
        field.label.querySelectorAll('button')
      ).find(button =>
        button.textContent
          .toLowerCase()
          .includes('remove video')
      );

      if (removeButton) {
        const originalRemove = removeButton.onclick;

        removeButton.onclick = event => {
          if (busy) return;

          if (originalRemove) {
            originalRemove.call(removeButton, event);
          }

          file.value = '';

          showUploadMessage(field, '');
          showFieldError(field, '');

          updateRequiredIndicators(form);

          if (form.validationAttempted) {
            checkForm(form);
          }
        };
      }
    }
  }

  // Thumbnail becomes mandatory for uploaded videos
  function updateRequiredIndicators(form) {
    const fields = getFields(form);

    const video = fields.get('video');
    const thumbnail = fields.get('thumbnail');

    if (video && thumbnail) {
      const required = Boolean(
        video.input.value.trim()
      );

      thumbnail.required = required;
      thumbnail.input.required = required;
      thumbnail.marker.hidden = !required;
    }
  }

  // Validate all fields and return field-specific errors
  function collectErrors(form) {
    const fields = getFields(form);
    const section = form.validationSection;
    const errors = new Map();

    const value = key =>
      fields.get(key)?.input.value.trim() || '';

    updateRequiredIndicators(form);

    for (const [key, field] of fields) {
      const currentValue = field.input.value.trim();

      if (field.required && !currentValue) {
        errors.set(
          key,
          requiredMessages[key] ||
          'This field is required.'
        );
      }

      // Validate email
      if (
        currentValue &&
        field.input.type === 'email' &&
        field.input.validity.typeMismatch
      ) {
        errors.set(
          key,
          'Please enter a valid email address.'
        );
      }

      // Validate standard URL fields
      if (
        currentValue &&
        field.input.type === 'url' &&
        !validHttpUrl(currentValue)
      ) {
        errors.set(
          key,
          'Enter a valid URL starting with https://.'
        );
      }

      // Validate WhatsApp number
      if (key === 'whatsapp' && currentValue) {
        if (!/^[1-9]\d{7,14}$/.test(currentValue)) {
          errors.set(
            key,
            'Enter 8–15 digits including country code, without +, spaces or letters. Example: 919876543210.'
          );
        }
      }

      // Validate image URL or local image path
      if (
        field.type === 'image' &&
        currentValue &&
        !/^img\/[\w.-]+$/i.test(currentValue) &&
        (
          !validHttpUrl(currentValue) ||
          !safeLink(currentValue)
        )
      ) {
        errors.set(
          key,
          'Enter a valid image URL or upload an image.'
        );
      }

      // Validate selected files that are not uploaded
      if (field.file?.files.length) {
        const selected = field.file.files[0];

        const error = fileValidation(
          selected,
          field.type
        );

        errors.set(
          key,
          error ||
          'You selected a file but have not uploaded it. Click Upload first.'
        );
      }
    }

    // Social media URL validation
    if (section === 'settings') {
      const socialDomains = {
        instagram: ['instagram.com'],
        personalInstagram: ['instagram.com'],
        youtube: ['youtube.com', 'youtu.be'],
        facebook: ['facebook.com', 'fb.com', 'fb.watch']
      };

      for (const [key, domains] of Object.entries(socialDomains)) {
        const urlValue = value(key);

        if (!urlValue) continue;

        try {
          const host = new URL(urlValue).hostname
            .toLowerCase();

          const allowed = domains.some(domain =>
            host === domain ||
            host.endsWith('.' + domain)
          );

          if (
            !validHttpUrl(urlValue) ||
            !safeLink(urlValue) ||
            !allowed
          ) {
            throw new Error('Invalid social URL');
          }

        } catch {
          const platform =
            key.toLowerCase().includes('instagram')
              ? 'Instagram'
              : key === 'youtube'
                ? 'YouTube'
                : 'Facebook';

          errors.set(
            key,
            `Please enter a valid ${platform} URL.`
          );
        }
      }
    }

    // Reels and YouTube validation
    if (section === 'media') {
      const url = value('url');
      const video = value('video');
      const thumbnail = value('thumbnail');

      let media = null;

      if (url) {
        try {
          media = mediaInfo(url);
        } catch {
          media = null;
        }

        if (!validHttpUrl(url) || !media) {
          errors.set(
            'url',
            'Enter a valid Instagram Reel, YouTube video or Shorts URL.'
          );
        }
      }

      if (
        video &&
        !validUploadedVideo(video)
      ) {
        errors.set(
          'video',
          'Please upload a valid MP4 or WebM video using the upload button.'
        );
      }

      // Instagram links alone cannot play in-site
      if (
        !video &&
        media?.kind !== 'YouTube' &&
        !errors.has('video')
      ) {
        errors.set(
          'video',
          'Upload the original Reel video, or enter a valid YouTube video link.'
        );
      }

      // Uploaded videos require a cover thumbnail
      if (
        video &&
        !thumbnail &&
        !errors.has('thumbnail')
      ) {
        errors.set(
          'thumbnail',
          'Please upload a cover thumbnail for this video.'
        );
      }
    }

    // Validate testimonial rating
    if (section === 'testimonials') {
      const rating = value('rating');

      if (rating && !/^[1-5]$/.test(rating)) {
        errors.set(
          'rating',
          'Please select a rating between 1 and 5.'
        );
      }
    }

    return errors;
  }

  // Display every error and optionally focus the first
  function checkForm(form, focusFirst = false) {
    const errors = collectErrors(form);
    const fields = getFields(form);

    for (const [key, field] of fields) {
      showFieldError(
        field,
        errors.get(key) || ''
      );
    }

    if (form.validationSummary) {
      form.validationSummary.hidden =
        errors.size === 0;

      form.validationSummary.textContent =
        errors.size
          ? `Please correct ${errors.size} highlighted ${errors.size === 1 ? 'field' : 'fields'} before continuing.`
          : '';
    }

    if (errors.size && focusFirst) {
      const firstField = Array.from(
        fields.values()
      ).find(field => errors.has(field.key));

      if (firstField) {
        const target =
          firstField.file &&
            !firstField.file.disabled &&
            (
              firstField.type === 'video' ||
              firstField.file.files.length
            )
            ? firstField.file
            : firstField.input;

        target.focus({ preventScroll: true });

        target.scrollIntoView({
          behavior: 'smooth',
          block: 'center'
        });
      }

      status(
        'Please correct the highlighted fields before continuing.',
        true
      );
    }

    return errors.size === 0;
  }

  // Install validation on each form
  function installValidation(form, section) {
    form.noValidate = true;
    form.validationSection = section;
    form.validationAttempted = false;

    const summary = E('div', 'validation-summary');

    summary.hidden = true;
    summary.setAttribute('role', 'alert');

    const controls =
      form.querySelector('.admin-toolbar') ||
      form.querySelector('button[type="submit"]');

    form.insertBefore(summary, controls);

    form.validationSummary = summary;

    updateRequiredIndicators(form);

    // Automatically revalidate when user corrects input
    function handleChange() {
      updateRequiredIndicators(form);

      if (form.validationAttempted) {
        checkForm(form);
      }
    }

    form.addEventListener('input', handleChange);
    form.addEventListener('change', handleChange);

    // Block the existing save handler when invalid
    form.addEventListener('submit', event => {
      if (busy) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }

      form.validationAttempted = true;

      if (!checkForm(form, true)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, true);
  }

  // Extend existing dynamic form fields
  buildField = function (definition, value, form) {
    const [key, labelText, type] = definition;

    originalBuildField(definition, value, form);

    const label = form.lastElementChild;

    const input = label.querySelector(
      `[name="${key}"]`
    );

    if (!input) return;

    const field = registerField(
      form,
      input,
      label,
      key,
      type,
      tab
    );

    if (type === 'image' || type === 'video') {
      configureUpload(form, field);
    }
  };

  // Extend existing save form
  entryForm = function (parent, value) {
    originalEntryForm(parent, value);

    const form = parent.lastElementChild;

    if (form?.tagName === 'FORM') {
      installValidation(form, tab);
    }
  };

  // Validate admin login fields
  const loginForm = $('login-form');

  if (loginForm) {
    for (const key of ['email', 'password']) {
      const input = loginForm.querySelector(
        `[name="${key}"]`
      );

      if (!input) continue;

      registerField(
        loginForm,
        input,
        input.closest('label'),
        key,
        input.type,
        'login'
      );
    }

    installValidation(loginForm, 'login');
  }

  // Prevent publishing with an unfinished entry
  $('publish').onclick = async function (event) {
    if (busy || demo) return;

    const form = $('editor').querySelector('form');

    if (form && (formDirty || edit === -2)) {
      form.validationAttempted = true;

      if (!checkForm(form, true)) {
        return;
      }

      status(
        'Please save the current entry to draft before publishing.',
        true
      );

      form.querySelector(
        'button[type="submit"]'
      )?.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });

      return;
    }

    return originalPublish.call(this, event);
  };

  // Refresh a form if the dashboard is already visible
  if (!$('dashboard').hidden) {
    renderEditor();
  }

})();
