document.addEventListener('DOMContentLoaded', () => {
    let socket = null;
    let spamCooldown = false;
    let mimeType = 'audio/webm';
    let replyingTo = null; 
    let contextMenuTargetId = null;
    let lastTypingSentAt = 0;

    function vibrate(pattern = 10) {
        if ("vibrate" in navigator) navigator.vibrate(pattern);
    }

    try {
        if (typeof io !== 'undefined') {
            socket = io({ reconnection: true, reconnectionAttempts: 8, timeout: 10000 });
        }
    } catch (e) {
        console.error(e);
    }

    const dom = {
        screens: {
            onboarding: document.getElementById('onboarding'),
            login: document.getElementById('login'),
            chat: document.getElementById('chat')
        },
        inputs: {
            nick: document.getElementById('nickname-input'),
            msg: document.getElementById('message-input'),
            file: document.getElementById('file-input')
        },
        btns: {
            start: document.getElementById('btn-start'),
            join: document.getElementById('btn-join'),
            back: document.getElementById('btn-back-home'),
            send: document.getElementById('send-btn'),
            mic: document.getElementById('mic-btn'),
            emoji: document.getElementById('emoji-btn'),
            attach: document.getElementById('attach-btn'),
            settings: document.getElementById('btn-settings'),
            closeSettings: document.getElementById('close-settings'),
            leave: document.getElementById('btn-leave'),
            recSend: document.getElementById('btn-send-rec'),
            recCancel: document.getElementById('btn-cancel-rec'),
            themeDark: document.getElementById('theme-dark'),
            themeLight: document.getElementById('theme-light')
        },
        chat: {
            window: document.getElementById('chat-window'),
            online: document.getElementById('online-count'),
            settingsPanel: document.getElementById('settings-panel'),
            typing: document.getElementById('typing-indicator'),
            roomTrigger: document.getElementById('room-info-trigger'),
            roomModal: document.getElementById('room-modal'),
            closeModal: document.getElementById('close-modal'),
            modalOnline: document.getElementById('modal-online'),
            normalUI: document.getElementById('normal-ui'),
            recUI: document.getElementById('recording-ui'),
            recTimer: document.getElementById('rec-timer'),
            replyBar: document.getElementById('reply-bar'),
            replyText: document.getElementById('reply-text'),
            replyName: document.getElementById('reply-name'),
            closeReply: document.getElementById('close-reply')
        },
        audio: document.getElementById('msg-sound'),
        toastContainer: document.getElementById('toast-container'),
        avatars: document.querySelectorAll('.avatar-option'),
        ctxMenu: document.getElementById('context-menu'),
        ctxCopy: document.getElementById('ctx-copy'),
        ctxReply: document.getElementById('ctx-reply'), // NEW
        ctxDelete: document.getElementById('ctx-delete'),
        lightbox: document.getElementById('lightbox'),
        lightboxImg: document.getElementById('lightbox-img'),
        closeLightbox: document.getElementById('close-lightbox')
    };

    let state = {
        nickname: '',
        color: ['#007AFF', '#AF52DE', '#FF2D55', '#FF9500'].includes(localStorage.getItem('chatColor')) ? localStorage.getItem('chatColor') : '#007AFF',
        avatar: 'ph-user',
        theme: ['dark', 'light'].includes(localStorage.getItem('chatTheme')) ? localStorage.getItem('chatTheme') : 'dark'
    };

    let mediaRecorder = null;
    let audioChunks = [];
    let recStartTime = null;
    let recInterval = null;

    if (document.documentElement) {
        document.documentElement.style.setProperty('--msg-me', state.color);
        updateColorActiveState(state.color);
        applyTheme(state.theme);
    }

    function showToast(msg) {
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.innerText = msg;
        dom.toastContainer.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    }

    function applyTheme(theme) {
        if (!['dark', 'light'].includes(theme)) theme = 'dark';
        document.documentElement.setAttribute('data-theme', theme);
        state.theme = theme;
        localStorage.setItem('chatTheme', theme);
        if (dom.btns.themeDark) {
            dom.btns.themeDark.classList.toggle('active', theme === 'dark');
            dom.btns.themeLight.classList.toggle('active', theme === 'light');
        }
    }

    function navigate(to) {
        Object.values(dom.screens).forEach(s => {
            if (s) {
                s.classList.remove('active');
                s.classList.add('hidden');
                s.style.display = 'none';
            }
        });

        const target = dom.screens[to];
        if (target) {
            target.style.display = 'flex';
            target.classList.remove('hidden');
            setTimeout(() => {
                target.classList.add('active');
            }, 10);
        }

        if (to === 'chat' && typeof gsap !== 'undefined') {
            gsap.from('.glass-header', { y: -50, opacity: 0, duration: 0.6, delay: 0.2 });
            gsap.from('.input-area-wrapper', { y: 50, opacity: 0, duration: 0.6, delay: 0.3 });
        }
    }

    if (dom.btns.start) {
        dom.btns.start.onclick = (e) => {
            e.preventDefault();
            vibrate(10);
            navigate('login');
        };
    }

    if (dom.btns.back) dom.btns.back.onclick = () => navigate('onboarding');

    dom.avatars.forEach(av => {
        av.addEventListener('click', () => {
            vibrate(10);
            dom.avatars.forEach(a => a.classList.remove('active'));
            av.classList.add('active');
            state.avatar = av.dataset.icon;
        });
    });

    if (dom.inputs.nick) {
        dom.inputs.nick.addEventListener('input', (e) => {
            const val = e.target.value.trim();
            if (dom.btns.join) dom.btns.join.disabled = val.length < 3 || val.length > 24 || /[<>\u0000-\u001F]/.test(val);
        });
    }

    if (dom.btns.join) {
        dom.btns.join.addEventListener('click', () => {
            vibrate(20);
            state.nickname = dom.inputs.nick.value.trim();
            if (!state.nickname || state.nickname.length < 3 || state.nickname.length > 24) return showToast('El alias debe tener entre 3 y 24 caracteres.');
            if (socket) socket.emit('join', { nickname: state.nickname, color: state.color, avatar: state.avatar });
            navigate('chat');
        });
    }

    if (dom.inputs.msg) {
        dom.inputs.msg.addEventListener('input', (e) => {
            const hasText = e.target.value.trim().length > 0;
            if (hasText) {
                if (dom.btns.send) dom.btns.send.classList.remove('hidden');
                if (dom.btns.mic) dom.btns.mic.classList.add('hidden');
                if (socket && Date.now() - lastTypingSentAt >= 1000) {
                    socket.emit('typing', true);
                    lastTypingSentAt = Date.now();
                }
            } else {
                if (dom.btns.send) dom.btns.send.classList.add('hidden');
                if (dom.btns.mic) dom.btns.mic.classList.remove('hidden');
            }
        });

        dom.inputs.msg.addEventListener('keyup', (e) => {
            if (e.key === 'Enter') sendMessage();
        });
    }

    if (dom.btns.send) dom.btns.send.addEventListener('click', sendMessage);

    window.initReply = function(id, text, name) {
        vibrate(10);
        replyingTo = { id, text, name };
        
        dom.chat.replyName.innerText = name;
        dom.chat.replyText.innerText = text.substring(0, 40) + (text.length > 40 ? '...' : '');
        
        dom.chat.replyBar.classList.remove('hidden');
        dom.inputs.msg.focus();
    };

    if (dom.chat.closeReply) {
        dom.chat.closeReply.addEventListener('click', () => {
            replyingTo = null;
            dom.chat.replyBar.classList.add('hidden');
        });
    }

    function sendMessage() {
        if (spamCooldown) {
            showToast("Espera un momento antes de enviar otro mensaje.");
            return;
        }
        const text = dom.inputs.msg.value.trim();
        if (!text) return;

        vibrate(30);
        const payload = { text, color: state.color };
        if (replyingTo) payload.replyTo = replyingTo;

        if (socket) socket.emit('chatMessage', payload);

        dom.inputs.msg.value = '';
        if (dom.btns.send) dom.btns.send.classList.add('hidden');
        if (dom.btns.mic) dom.btns.mic.classList.remove('hidden');
        
        replyingTo = null;
        dom.chat.replyBar.classList.add('hidden');
        dom.inputs.msg.focus();

        spamCooldown = true;
        setTimeout(() => spamCooldown = false, 1500);
    }

    if (dom.btns.mic) {
        dom.btns.mic.addEventListener('click', async () => {
            vibrate(50);
            try {
                if (!navigator.mediaDevices) return alert("Navegador no soporta audio.");
                
                const types = [
                    'audio/webm;codecs=opus',
                    'audio/webm',
                    'audio/mp4',
                    'audio/ogg'
                ];
                
                mimeType = types.find(t => MediaRecorder.isTypeSupported(t)) || '';
                if(!mimeType) {
                    alert("Tu navegador no soporta grabación de audio compatible.");
                    return;
                }

                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                mediaRecorder = new MediaRecorder(stream, { mimeType: mimeType });
                audioChunks = [];

                mediaRecorder.ondataavailable = event => {
                    if (event.data.size > 0) audioChunks.push(event.data);
                };
                
                mediaRecorder.addEventListener('stop', () => stream.getTracks().forEach(track => track.stop()), { once: true });

                mediaRecorder.start();
                startRecTimer();

                dom.chat.normalUI.classList.add('hidden');
                dom.chat.recUI.classList.remove('hidden');
            } catch (err) {
                console.error(err);
                alert("Microfono denegado o error de hardware.");
            }
        });
    }

    if (dom.btns.recCancel) {
        dom.btns.recCancel.addEventListener('click', () => {
            vibrate(20);
            if (mediaRecorder) mediaRecorder.stop();
            resetRecUI();
        });
    }

    if (dom.btns.recSend) {
        dom.btns.recSend.addEventListener('click', () => {
            vibrate(50);
            if(spamCooldown) {
                showToast("Espera un momento...");
                return;
            }
            if (mediaRecorder && mediaRecorder.state !== 'inactive') {
                mediaRecorder.stop();
                mediaRecorder.onstop = () => {
                    const audioBlob = new Blob(audioChunks, { type: mimeType.split(';')[0] });
                    const reader = new FileReader();
                    reader.readAsDataURL(audioBlob);
                    reader.onloadend = () => {
                        if (audioBlob.size > 1024 * 1024) {
                            showToast('El audio supera el límite de 1 MB.');
                            return;
                        }
                        if (socket) socket.emit('chatMessage', { text: '', color: state.color, audio: reader.result });
                    };
                    resetRecUI();
                    spamCooldown = true;
                    setTimeout(() => spamCooldown = false, 1500);
                };
            }
        });
    }

    function startRecTimer() {
        recStartTime = Date.now();
        recInterval = setInterval(() => {
            const diff = Math.min(60, Math.floor((Date.now() - recStartTime) / 1000));
            if (diff >= 60 && mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
            const m = Math.floor(diff / 60).toString().padStart(2, '0');
            const s = (diff % 60).toString().padStart(2, '0');
            if (dom.chat.recTimer) dom.chat.recTimer.innerText = `${m}:${s}`;
        }, 1000);
    }

    function resetRecUI() {
        clearInterval(recInterval);
        if (dom.chat.recTimer) dom.chat.recTimer.innerText = "00:00";
        dom.chat.recUI.classList.add('hidden');
        dom.chat.normalUI.classList.remove('hidden');
    }

    if (dom.chat.roomTrigger) dom.chat.roomTrigger.addEventListener('click', () => {
        dom.chat.roomModal.classList.add('active');
        dom.chat.roomModal.classList.remove('hidden');
    });

    if (dom.chat.closeModal) dom.chat.closeModal.addEventListener('click', () => {
        dom.chat.roomModal.classList.remove('active');
        setTimeout(() => dom.chat.roomModal.classList.add('hidden'), 300);
    });

    if (dom.btns.settings) dom.btns.settings.addEventListener('click', () => dom.chat.settingsPanel.classList.add('open'));
    if (dom.btns.closeSettings) dom.btns.closeSettings.addEventListener('click', () => dom.chat.settingsPanel.classList.remove('open'));
    if (dom.btns.leave) dom.btns.leave.addEventListener('click', () => location.reload());

    if(dom.btns.themeDark) dom.btns.themeDark.onclick = () => applyTheme('dark');
    if(dom.btns.themeLight) dom.btns.themeLight.onclick = () => applyTheme('light');

    document.querySelectorAll('.c-opt').forEach(opt => {
        opt.addEventListener('click', () => {
            vibrate(10);
            const color = opt.dataset.color;
            state.color = color;
            localStorage.setItem('chatColor', color);
            document.documentElement.style.setProperty('--msg-me', color);
            updateColorActiveState(color);
        });
    });

    function updateColorActiveState(color) {
        document.querySelectorAll('.c-opt').forEach(o => o.classList.remove('active'));
        const active = document.querySelector(`.c-opt[data-color="${color}"]`);
        if (active) active.classList.add('active');
    }

    document.addEventListener('click', (e) => {
        if (dom.ctxMenu && !dom.ctxMenu.contains(e.target)) {
            dom.ctxMenu.classList.add('hidden');
        }
    });

    if (dom.ctxCopy) {
        dom.ctxCopy.addEventListener('click', () => {
            if (contextMenuTargetId) {
                const el = document.getElementById(`msg-${contextMenuTargetId}`);
                if (el) {
                    const text = el.querySelector('.bubble').innerText;
                    navigator.clipboard.writeText(text).then(() => showToast("Texto copiado"));
                }
            }
            dom.ctxMenu.classList.add('hidden');
        });
    }

    if (dom.ctxDelete) {
        dom.ctxDelete.addEventListener('click', () => {
            if (contextMenuTargetId) {
                if (socket) socket.emit('deleteMessage', contextMenuTargetId);
                vibrate(20);
            }
            dom.ctxMenu.classList.add('hidden');
        });
    }

    if (dom.ctxReply) {
        dom.ctxReply.addEventListener('click', () => {
            if (contextMenuTargetId) {
                const el = document.getElementById(`msg-${contextMenuTargetId}`);
                if (el) {
                    let text = '(Multimedia)';
                    const bubble = el.querySelector('.bubble');
                    if(bubble && !bubble.querySelector('audio') && !bubble.querySelector('.custom-audio-player')) {
                         text = bubble.innerText;
                    }
                    
                    const name = el.querySelector('.sender-name') ? el.querySelector('.sender-name').innerText : 'Tú';
                    initReply(contextMenuTargetId, text, name);
                }
            }
            dom.ctxMenu.classList.add('hidden');
        });
    }

    if (dom.lightbox) {
        dom.lightbox.addEventListener('click', (e) => {
            if(e.target === dom.lightbox || e.target === dom.closeLightbox || e.target.parentElement === dom.closeLightbox) {
                dom.lightbox.classList.add('hidden');
                dom.lightboxImg.src = '';
            }
        });
    }
    
    function openLightbox(src) {
        dom.lightboxImg.src = src;
        dom.lightbox.classList.remove('hidden');
    }

    if (socket) {
        socket.on('spamWarning', (msg) => showToast(msg));
        
        socket.on('history', msgs => {
            if (dom.chat.window) {
                const historyLabel = document.createElement('div');
                historyLabel.className = 'date-divider';
                historyLabel.textContent = 'Historial';
                dom.chat.window.replaceChildren(historyLabel);
                if (dom.chat.typing) dom.chat.window.appendChild(dom.chat.typing);
                msgs.forEach(addMessageToDOM);
                scrollToBottom();
            }
        });
        socket.on('message', msg => {
            vibrate(10);
            addMessageToDOM(msg);
            scrollToBottom();
        });
        socket.on('onlineCount', count => {
            if (dom.chat.online) dom.chat.online.innerText = count;
            if (dom.chat.modalOnline) dom.chat.modalOnline.innerText = count;
        });
        socket.on('displayTyping', data => {
            if (dom.chat.typing) data.isTyping ? dom.chat.typing.classList.remove('hidden') : dom.chat.typing.classList.add('hidden');
            scrollToBottom();
        });
        socket.on('updateMessage', (updatedMsg) => {
            const msgEl = document.getElementById(`msg-${updatedMsg.id}`);
            if (msgEl) {
                let reactDisplay = msgEl.querySelector('.reaction-display');
                if (!reactDisplay) {
                    reactDisplay = document.createElement('div');
                    reactDisplay.className = 'reaction-display';
                    msgEl.appendChild(reactDisplay);
                }
                reactDisplay.replaceChildren(...Object.keys(updatedMsg.reactions || {}).map((emoji) => { const item = document.createElement('span'); item.textContent = emoji; return item; }));
            }
        });
        socket.on('messageDeleted', (msgId) => {
            const el = document.getElementById(`msg-${msgId}`);
            if (el) {
                el.classList.add('deleting');
                setTimeout(() => el.remove(), 300);
            }
        });
    }

    function addMessageToDOM(msg) {
        if (!dom.chat.window || !msg || typeof msg !== 'object') return;
        if (msg.type === 'system') {
            const divider = document.createElement('div');
            divider.className = 'date-divider';
            divider.style.marginTop = '10px';
            divider.textContent = String(msg.text || '').slice(0, 160);
            dom.chat.window.insertBefore(divider, dom.chat.typing);
            return;
        }

        if (typeof msg.id !== 'string' || document.getElementById(`msg-${msg.id}`)) return;
        const isMe = Boolean(socket && msg.senderId === socket.id);
        if (!isMe && dom.audio) {
            dom.audio.currentTime = 0;
            dom.audio.play().catch(() => {});
        }

        const wrapper = document.createElement('div');
        wrapper.id = `msg-${msg.id}`;
        wrapper.className = `msg-wrapper ${isMe ? 'me' : 'other'}`;

        wrapper.addEventListener('dblclick', () => {
            vibrate(30);
            if (socket) socket.emit('react', { messageId: msg.id, emoji: '❤️' });
            if (typeof gsap !== 'undefined') gsap.to(wrapper, { scale: 1.1, duration: 0.1, yoyo: true, repeat: 1 });
        });

        const openContext = (event) => {
            event.preventDefault();
            vibrate(50);
            contextMenuTargetId = msg.id;
            if (window.innerWidth > 800) {
                dom.ctxMenu.style.top = `${event.pageY}px`;
                dom.ctxMenu.style.left = `${event.pageX}px`;
            } else {
                dom.ctxMenu.style.top = '';
                dom.ctxMenu.style.left = '';
            }
            if (dom.ctxDelete) dom.ctxDelete.style.display = isMe ? 'flex' : 'none';
            dom.ctxMenu.classList.remove('hidden');
        };
        wrapper.addEventListener('contextmenu', openContext);
        let pressTimer;
        wrapper.addEventListener('touchstart', (event) => {
            pressTimer = setTimeout(() => openContext(event), 500);
        }, { passive: false });
        wrapper.addEventListener('touchend', () => clearTimeout(pressTimer));
        wrapper.addEventListener('touchmove', () => clearTimeout(pressTimer));

        const replyButton = document.createElement('button');
        replyButton.type = 'button';
        replyButton.className = 'swipe-reply-btn';
        replyButton.setAttribute('aria-label', 'Responder mensaje');
        const replyIcon = document.createElement('i');
        replyIcon.className = 'ph-bold ph-arrow-u-up-left';
        replyButton.appendChild(replyIcon);
        replyButton.addEventListener('click', (event) => {
            event.stopPropagation();
            initReply(msg.id, String(msg.text || '(Multimedia)'), String(msg.senderName || 'Usuario'));
        });

        if (!isMe) {
            const sender = document.createElement('div');
            sender.className = 'sender-name';
            const avatar = document.createElement('i');
            const allowedAvatars = ['ph-user', 'ph-alien', 'ph-robot', 'ph-cat'];
            avatar.className = `ph-fill ${allowedAvatars.includes(msg.avatar) ? msg.avatar : 'ph-user'}`;
            avatar.style.marginRight = '4px';
            sender.append(avatar, document.createTextNode(String(msg.senderName || 'Usuario').slice(0, 24)));
            wrapper.appendChild(sender);
        }

        if (msg.replyTo && typeof msg.replyTo === 'object') {
            const replyContext = document.createElement('div');
            replyContext.className = 'reply-context';
            const replyName = document.createElement('span');
            replyName.className = 'reply-context-name';
            replyName.textContent = String(msg.replyTo.name || 'Usuario').slice(0, 24);
            const replyText = document.createElement('span');
            replyText.className = 'reply-context-text';
            replyText.textContent = String(msg.replyTo.text || '').slice(0, 120);
            replyContext.append(replyName, replyText);
            replyContext.addEventListener('click', () => {
                const original = document.getElementById(`msg-${String(msg.replyTo.id || '')}`);
                if (original) original.scrollIntoView({ behavior: 'smooth', block: 'center' });
            });
            const replyBubble = document.createElement('div');
            replyBubble.className = 'bubble';
            replyBubble.appendChild(replyContext);
            wrapper.appendChild(replyBubble);
        }

        if (msg.text) {
            const bubble = document.createElement('div');
            bubble.className = 'bubble';
            bubble.textContent = String(msg.text).slice(0, 2000);
            wrapper.appendChild(bubble);
        }

        if (typeof msg.image === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(msg.image)) {
            const image = document.createElement('img');
            image.className = 'msg-image';
            image.alt = 'Imagen adjunta';
            image.src = msg.image;
            image.addEventListener('click', () => openLightbox(msg.image));
            wrapper.appendChild(image);
        }

        if (typeof msg.audio === 'string' && /^data:audio\/(webm|ogg|mp4);base64,/.test(msg.audio)) {
            const audioId = `audio-${msg.id}`;
            const bubble = document.createElement('div');
            bubble.className = 'bubble';
            const player = document.createElement('div');
            player.className = 'custom-audio-player';
            const playButton = document.createElement('button');
            playButton.type = 'button';
            playButton.className = 'play-pause-btn';
            playButton.setAttribute('aria-label', 'Reproducir audio');
            const playIcon = document.createElement('i');
            playIcon.className = 'ph-fill ph-play';
            playButton.appendChild(playIcon);
            const progressContainer = document.createElement('div');
            progressContainer.className = 'audio-progress-container';
            const progressBar = document.createElement('div');
            progressBar.className = 'audio-progress-bar';
            const progressFill = document.createElement('div');
            progressFill.className = 'audio-progress-fill';
            progressFill.id = `fill-${audioId}`;
            progressBar.appendChild(progressFill);
            const timeLabel = document.createElement('div');
            timeLabel.className = 'audio-time';
            timeLabel.id = `time-${audioId}`;
            timeLabel.textContent = '0:00';
            progressContainer.append(progressBar, timeLabel);
            const audio = document.createElement('audio');
            audio.id = audioId;
            audio.src = msg.audio;
            audio.addEventListener('timeupdate', () => window.updateAudioUI(audioId));
            audio.addEventListener('ended', () => window.resetAudioUI(audioId));
            playButton.addEventListener('click', () => window.toggleAudio(audioId));
            player.append(playButton, progressContainer, audio);
            bubble.appendChild(player);
            wrapper.appendChild(bubble);
        }

        if (msg.reactions && typeof msg.reactions === 'object') {
            const emojis = Object.keys(msg.reactions).filter((emoji) => ['❤️', '😂', '😍', '😮', '😢', '👍', '🔥'].includes(emoji));
            if (emojis.length) {
                const reactionDisplay = document.createElement('div');
                reactionDisplay.className = 'reaction-display';
                emojis.forEach((emoji) => {
                    const reaction = document.createElement('span');
                    reaction.textContent = emoji;
                    reactionDisplay.appendChild(reaction);
                });
                wrapper.appendChild(reactionDisplay);
            }
        }

        wrapper.appendChild(replyButton);
        dom.chat.window.insertBefore(wrapper, dom.chat.typing);
    }

    window.toggleAudio = function(id) {
        const audio = document.getElementById(id);
        const btn = audio.parentElement.querySelector('.play-pause-btn i');
        if(audio.paused) {
            document.querySelectorAll('audio').forEach(a => { if(a.id !== id && !a.paused) { a.pause(); a.currentTime=0; resetAudioUI(a.id); }});
            const playPromise = audio.play();
            if (playPromise !== undefined) {
                playPromise.then(_ => { btn.classList.replace('ph-play', 'ph-pause'); }).catch(console.error);
            }
        } else {
            audio.pause();
            btn.classList.replace('ph-pause', 'ph-play');
        }
    };

    window.updateAudioUI = function(id) {
        const audio = document.getElementById(id);
        const fill = document.getElementById(`fill-${id}`);
        const time = document.getElementById(`time-${id}`);
        if(audio.duration) {
            const pct = (audio.currentTime / audio.duration) * 100;
            fill.style.width = `${pct}%`;
            const m = Math.floor(audio.currentTime / 60);
            const s = Math.floor(audio.currentTime % 60).toString().padStart(2, '0');
            time.innerText = `${m}:${s}`;
        }
    };

    window.resetAudioUI = function(id) {
        const audio = document.getElementById(id);
        if(!audio) return;
        const btn = audio.parentElement.querySelector('.play-pause-btn i');
        const fill = document.getElementById(`fill-${id}`);
        if(btn) btn.classList.replace('ph-pause', 'ph-play');
        if(fill) fill.style.width = '0%';
    };

    function scrollToBottom() { setTimeout(() => { if (dom.chat.window) dom.chat.window.scrollTop = dom.chat.window.scrollHeight; }, 10); }

    if (dom.btns.attach) dom.btns.attach.addEventListener('click', () => dom.inputs.file.click());
    if (dom.inputs.file) dom.inputs.file.addEventListener('change', function() {
        if (this.files[0]) {
            const file = this.files[0];
            const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
            if (!allowedTypes.includes(file.type) || file.size > 2 * 1024 * 1024) {
                showToast('Selecciona una imagen JPG, PNG o WEBP de hasta 2 MB.');
                this.value = '';
                return;
            }
            const reader = new FileReader();
            reader.onload = e => {
                if (socket) socket.emit('chatMessage', { text: '', color: state.color, image: e.target.result });
            };
            reader.readAsDataURL(file);
            this.value = '';
        }
    });

    if (window.EmojiButton && dom.btns.emoji) {
        const picker = new window.EmojiButton({
            position: 'bottom-start',
            theme: 'dark',
            autoHide: false,
            rows: 6,
            recentsCount: 16,
            showSearch: true,
            searchPosition: 'top',
            emojiSize: '1.8rem',
            style: 'twemoji'
        });
        picker.on('emoji', s => {
            if (dom.inputs.msg) {
                dom.inputs.msg.value += s.emoji;
                dom.btns.send.classList.remove('hidden');
                dom.btns.mic.classList.add('hidden');
                dom.inputs.msg.focus();
            }
        });
        dom.btns.emoji.addEventListener('click', () => picker.togglePicker(dom.btns.emoji));
    }
});