// ==UserScript==
// @name         Gemini Session Manager (v1.0 - Official)
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  A professional, draggable session manager for Gemini with batch delete and auto-test capabilities.
// @author       You
// @match        https://gemini.google.com/*
// @icon         https://www.gstatic.com/images/branding/product/1x/googleg_48dp.png
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    // --- Helpers ---
    const el = (tag, styles = {}, classes = [], text = null) => {
        const e = document.createElement(tag);
        if (classes.length) e.classList.add(...classes);
        if (text) e.textContent = text;
        Object.assign(e.style, styles);
        return e;
    };
    const append = (p, ...c) => c.forEach(k => k && p.appendChild(k));
    const delay = ms => new Promise(r => setTimeout(r, ms));

    // --- Icons (CSP Safe) ---
    function createIcon(name) {
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("width", "18");
        svg.setAttribute("height", "18");
        svg.setAttribute("fill", "currentColor");
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        const d = {
            close: "M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"
        };
        path.setAttribute("d", d[name] || "");
        svg.appendChild(path);
        return svg;
    }

    // --- UI Setup ---
    function inject() {
        if (document.getElementById('gsm-root-v1')) return;

        console.log('[GSM] Injecting Official v1.0 UI');

        const root = el('div'); root.id = 'gsm-root-v1'; root.style.fontFamily = 'Inter, system-ui, -apple-system, sans-serif';

        // Icon (Official v1.0 Position: 320px)
        const icon = el('div', {
            position: 'fixed', top: '100px', left: '320px', width: '64px', height: '64px',
            background: '#fff', borderRadius: '50%',
            boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'move', zIndex: '999999', color: '#1a73e8', fontWeight: '700', fontSize: '15px',
            userSelect: 'none', border: '1px solid #eee'
        }, [], 'Clear');
        icon.id = 'gsm-icon-v1';

        // Panel (Locked at Icon+80px)
        const panel = el('div', {
            position: 'fixed', top: '100px', left: '400px', width: '340px', background: 'white',
            borderRadius: '20px', boxShadow: '0 16px 48px rgba(0,0,0,0.16)', display: 'none', flexDirection: 'column',
            zIndex: '999998', overflow: 'hidden', border: '1px solid rgba(0,0,0,0.06)'
        });
        panel.id = 'gsm-panel-v1';

        // Header
        const header = el('div', {
            padding: '20px 24px', borderBottom: '1px solid #f2f2f2', display: 'flex', justifyContent: 'space-between',
            cursor: 'move', userSelect: 'none', background: '#fff', alignItems: 'center'
        });
        header.appendChild(el('span', { fontWeight: '700', color: '#1a1a1a', letterSpacing: '-0.2px' }, [], 'Gemini Session Manager'));

        const close = el('div', { cursor: 'default', color: '#888', display: 'flex' });
        close.appendChild(createIcon('close'));
        close.onmousedown = e => e.stopPropagation();
        close.onclick = () => panel.style.display = 'none';
        append(header, close);

        // Actions
        const actions = el('div', { padding: '14px', background: '#fafafa', display: 'flex', gap: '12px', borderBottom: '1px solid #f2f2f2' });

        const btnNew = el('button', { background: '#1a73e8', color: 'white', border: 'none', padding: '10px 18px', borderRadius: '10px', cursor: 'default', fontWeight: '600', fontSize: '13px' }, [], '新建测试');
        btnNew.onclick = runAutoNewChat;

        const btnDel = el('button', { background: 'white', color: '#ea4335', border: '1px solid #f2f2f2', padding: '10px 18px', borderRadius: '10px', cursor: 'default', fontWeight: '600', fontSize: '13px', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }, [], '删除选中');
        btnDel.id = 'gsm-btn-del-v1';
        btnDel.onclick = runBatchDelete;

        const btnRef = el('button', { background: 'white', color: '#5f6368', border: '1px solid #f2f2f2', padding: '10px 18px', borderRadius: '10px', cursor: 'default', fontWeight: '600', fontSize: '13px' }, [], '刷新');
        btnRef.onclick = scanSessions;

        append(actions, btnNew, btnDel, btnRef);

        // List
        const ul = el('ul', { listStyle: 'none', padding: '0', margin: '0', maxHeight: '400px', minHeight: '120px', overflowY: 'auto' });
        ul.id = 'gsm-list-v1';

        // Status
        const status = el('div', { padding: '12px', fontSize: '12px', color: '#9aa0a6', textAlign: 'center', borderTop: '1px solid #f2f2f2', background: '#fff' }, [], 'Version 1.0 (Official)');
        status.id = 'gsm-status-v1';

        append(panel, header, actions, ul, status);
        append(root, icon, panel);
        document.body.appendChild(root);

        bindGlobalDrag(icon, true);
        bindGlobalDrag(header, false);

        icon.onclick = () => {
            if (icon.getAttribute('data-dragged') === 'true') return;
            panel.style.display = panel.style.display === 'none' ? 'flex' : 'none';
            if (panel.style.display === 'flex') scanSessions();
        };
    }

    function bindGlobalDrag(handle, isIcon) {
        let startX, startY;
        const icon = document.getElementById('gsm-icon-v1');
        const panel = document.getElementById('gsm-panel-v1');

        handle.addEventListener('mousedown', e => {
            if (e.target.closest && e.target.closest('svg')) return;
            e.preventDefault();
            if (isIcon) handle.setAttribute('data-dragged', 'false');
            startX = e.clientX;
            startY = e.clientY;
            const rect = icon.getBoundingClientRect();
            const initialLeft = rect.left;
            const initialTop = rect.top;

            const move = em => {
                const dx = em.clientX - startX;
                const dy = em.clientY - startY;
                if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
                    if (isIcon) handle.setAttribute('data-dragged', 'true');
                    const newLeft = initialLeft + dx;
                    const newTop = initialTop + dy;
                    icon.style.left = newLeft + 'px';
                    icon.style.top = newTop + 'px';
                    panel.style.left = (newLeft + 80) + 'px';
                    panel.style.top = newTop + 'px';
                }
            };
            const up = () => {
                document.removeEventListener('mousemove', move);
                document.removeEventListener('mouseup', up);
            };
            document.addEventListener('mousemove', move);
            document.addEventListener('mouseup', up);
        });
    }

    function log(msg) {
        const s = document.getElementById('gsm-status-v1');
        if (s) s.textContent = msg;
    }

    // --- Core Logic ---
    function scanSessions() {
        const ul = document.getElementById('gsm-list-v1');
        while (ul.firstChild) ul.removeChild(ul.firstChild);
        log('Scanning sessions...');
        const allLinks = Array.from(document.querySelectorAll('a'));
        const unique = new Map();
        allLinks.forEach(a => {
            try {
                const href = a.href;
                if (!href || !href.includes('/app/') && !href.includes('/chat/')) return;
                if (href.endsWith('/app')) return;
                let t = (a.textContent || '').trim();
                const deep = a.querySelector('[data-test-id="title"]');
                if (deep) t = deep.textContent.trim();
                // Filter out main buttons
                const lowerT = t.toLowerCase();
                if (!t || lowerT.includes('新对话') || lowerT.includes('new chat') || t.startsWith('Gemini')) return;
                if (!unique.has(href)) unique.set(href, { href, title: t, el: a });
            } catch (e) { }
        });
        if (unique.size === 0) {
            ul.appendChild(el('li', { padding: '30px', textAlign: 'center', color: '#ccc' }, [], 'No sessions loaded'));
            return;
        }
        unique.forEach(item => {
            const li = el('li', {
                padding: '14px 24px', borderBottom: '1px solid #f8f8f8', display: 'flex', alignItems: 'center', cursor: 'default'
            });
            li.dataset.href = item.href;
            li.onmouseover = () => li.style.background = '#f9fbff';
            li.onmouseout = () => li.style.background = 'white';
            const cb = el('input'); cb.type = 'checkbox'; cb.style.marginRight = '14px'; cb.style.transform = 'scale(1.1)'; cb.style.cursor = 'default';
            const text = el('span', { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1, fontSize: '13px', color: '#3c4043' }, [], item.title);
            li.onclick = (e) => { if (e.target === cb) return; cb.checked = !cb.checked; };
            append(li, cb, text);
            ul.appendChild(li);
        });
        log(`${unique.size} sessions found`);
    }

    async function runAutoNewChat() {
        log('Starting test session...');
        let newBtn = null;
        const candidates = Array.from(document.querySelectorAll('span, div, a, button, mat-icon'));
        for (const c of candidates) {
            const l = (c.getAttribute('aria-label') || '').toLowerCase().trim();
            const t = (c.textContent || '').trim().toLowerCase();
            if (t === '发起新对话' || t === '开始新对话' || l === 'new chat' || l === 'create new chat' || (t.includes('新对话') && t.length < 10)) {
                newBtn = c; break;
            }
            const svg = c.querySelector('svg path[d*="M19 13h-6v6"]');
            if (svg) {
                const interactive = c.closest('button') || c.closest('a') || (c.getAttribute('role') === 'button' ? c : null);
                if (interactive) { newBtn = interactive; break; }
            }
        }
        if (!newBtn) return;
        newBtn.click();
        await delay(2000);
        const inputDiv = document.querySelector('div[contenteditable="true"]') || document.querySelector('.rich-textarea');
        if (!inputDiv) return;
        inputDiv.focus();
        while (inputDiv.firstChild) inputDiv.removeChild(inputDiv.firstChild);
        const p = document.createElement('p');
        p.textContent = 'Auto test ' + new Date().toLocaleTimeString();
        inputDiv.appendChild(p);
        inputDiv.dispatchEvent(new Event('input', { bubbles: true }));
        await delay(600);
        const sendBtn = document.querySelector('button[aria-label*="Send"], button[aria-label*="发送"]');
        if (sendBtn) sendBtn.click();
        else inputDiv.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true }));
    }

    async function runBatchDelete() {
        const checked = Array.from(document.querySelectorAll('#gsm-list-v1 input:checked'));
        if (!checked.length) return;
        if (!confirm(`确认批量删除这 ${checked.length} 个选中的对话？`)) return;

        log(`Task running...`);
        for (const cb of checked) {
            const li = cb.closest('li');
            const searchHref = li.dataset.href;
            const link = Array.from(document.querySelectorAll('a')).find(a => a.href === searchHref);
            if (link && await deleteOneSession(link)) {
                li.style.textDecoration = 'line-through';
                li.style.opacity = '0.3';
                cb.checked = false;
            } else {
                li.style.backgroundColor = '#fff0f0';
            }
            await delay(800);
        }
        await delay(1000);
        scanSessions(); // Auto-refresh logic
    }

    async function deleteOneSession(link) {
        try {
            const container = link.closest('div[data-test-id="conversation-container"]') || link.closest('li') || link.parentElement;
            container.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
            await delay(300);
            let moreBtn = Array.from(container.querySelectorAll('button')).find(b => {
                const l = (b.getAttribute('aria-label') || '').toLowerCase();
                return l.includes('more') || l.includes('更多') || l.includes('options');
            });
            if (!moreBtn) return false;
            moreBtn.click();
            await delay(500);
            const menuItems = Array.from(document.querySelectorAll('[role="menuitem"], .mat-menu-item'));
            const delItem = menuItems.find(el => {
                const t = (el.textContent || '').trim().toLowerCase();
                if (t === 'delete' || t === '删除') return true;
                const svg = el.querySelector('svg path');
                if (svg && (svg.getAttribute('d') || '').includes('M6 19c0 1.1.9 2 2 2h8')) return true;
                return false;
            });
            if (!delItem) return false;
            delItem.click();
            await delay(600);
            const confirmBtns = Array.from(document.querySelectorAll('[role="dialog"] button'));
            const finalBtn = confirmBtns.find(b => {
                const t = (b.textContent || '').trim().toLowerCase();
                return t === 'delete' || t === '删除';
            });
            if (!finalBtn) return false;
            finalBtn.click();
            return true;
        } catch (e) { return false; }
    }

    // --- Init ---
    window.addEventListener('load', () => setTimeout(inject, 2000));
    setInterval(() => { if (!document.getElementById('gsm-root-v1')) inject(); }, 5000);

})();
