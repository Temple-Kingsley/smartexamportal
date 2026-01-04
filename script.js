// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyDjRUsm_CFRF8EuSdr0NnZ0q1kUaUG62iA",
  authDomain: "examportal-407e7.firebaseapp.com",
  projectId: "examportal-407e7",
  storageBucket: "examportal-407e7.firebasestorage.app",
  messagingSenderId: "626118385458",
  appId: "1:626118385458:web:0ed5c9fa62d47afd6f012b",
  measurementId: "G-534NCSR0MF"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);

// PERSISTENT CREATOR LOGIC
window.addDet = () => {
    let el = document.createElement('input'); el.className = 'det-q'; el.placeholder = 'Detail (e.g. Name)';
    document.getElementById('det-list').appendChild(el);
};

window.addObj = () => {
    let id = Date.now();
    let div = document.createElement('div'); div.className = 'obj-item'; div.style.border = '1px solid #ddd';
    div.innerHTML = `<input type="text" class="o-q" placeholder="Question">
    <div id="opts-${id}">
        <input type="radio" name="ans-${id}" value="0"> <input type="text" class="o-opt" placeholder="Option 1">
        <input type="radio" name="ans-${id}" value="1"> <input type="text" class="o-opt" placeholder="Option 2">
    </div>
    <button onclick="addOpt('${id}')">+ Add Option (Max 5)</button>`;
    document.getElementById('obj-list').appendChild(div);
};

window.addOpt = (id) => {
    let area = document.getElementById(`opts-${id}`);
    if(area.querySelectorAll('.o-opt').length < 5) {
        let div = document.createElement('div');
        div.innerHTML = `<input type="radio" name="ans-${id}" value="${area.children.length}"> <input type="text" class="o-opt" placeholder="Next Option">`;
        area.appendChild(div);
    }
};

window.addTh = () => {
    let div = document.createElement('div');
    div.innerHTML = `<input type="text" class="t-id" placeholder="1a" style="width:40px"> <input type="text" class="t-q" placeholder="Theory Question">`;
    document.getElementById('th-list').appendChild(div);
};

// PUBLISH & ONE-TIME LINK
window.publish = async () => {
    let key = Math.random().toString(36).substr(2, 6).toUpperCase();
    let data = {
        id: document.getElementById('ex-id').value,
        info: document.getElementById('ex-info').value,
        details: Array.from(document.querySelectorAll('.det-q')).map(i => i.value),
        objMark: document.getElementById('obj-mark').value,
        overall: document.getElementById('max-score').value,
        thInstr: document.getElementById('th-instr').value,
        time: (parseInt(document.getElementById('h').value)||0)*3600 + (parseInt(document.getElementById('m').value)||0)*60 + (parseInt(document.getElementById('s').value)||0),
        objs: Array.from(document.querySelectorAll('.obj-item')).map(item => ({
            q: item.querySelector('.o-q').value,
            opts: Array.from(item.querySelectorAll('.o-opt')).map(o => o.value),
            correct: item.querySelector('input:checked')?.value
        })),
        theory: Array.from(document.querySelectorAll('.t-q')).map((q, i) => ({
            id: document.querySelectorAll('.t-id')[i].value,
            q: q.value
        }))
    };
    await set(ref(db, 'exams/' + key), data);
    document.getElementById('link-box').innerHTML = `Link: ${window.location.origin + window.location.pathname}?exam=${key}`;
};

// STUDENT SIDE
window.onload = async () => {
    const urlParams = new URLSearchParams(window.location.search);
    const examId = urlParams.get('exam');
    if(examId) {
        let snap = await get(child(ref(db), 'exams/' + examId));
        if(!snap.exists()) return alert("Invalid Exam");
        window.activeExam = snap.val();
        window.activeExamId = examId;
        showScreen('p-exam');
        startCountdown();
    }
};

function startCountdown() {
    let cd = document.getElementById('countdown'); cd.classList.remove('hidden');
    let count = 5;
    let itv = setInterval(() => {
        count--; cd.innerText = count;
        if(count <= 0) { clearInterval(itv); cd.classList.add('hidden'); renderExam(); }
    }, 1000);
}

function renderExam() {
    let ex = window.activeExam;
    let ui = document.getElementById('exam-ui');
    let html = `<h2>${ex.id}</h2><p>${ex.info}</p>`;
    ex.objs.forEach((o, i) => {
        html += `<div class="q-box"><b>${i+1}. ${o.q}</b><br>`;
        o.opts.forEach((opt, oi) => html += `<label><input type="radio" name="ob-${i}" value="${oi}"> ${opt}</label><br>`);
        html += `</div>`;
    });
    html += `<h3>Theory</h3><p>${ex.thInstr}</p>`;
    ex.theory.forEach((t, i) => {
        html += `<div class="q-box"><b>${t.id}. ${t.q}</b><textarea class="th-ans" data-id="${t.id}"></textarea></div>`;
    });
    ui.innerHTML = html;
    startTimer(ex.time);
    document.addEventListener("visibilitychange", () => { if(document.hidden) finish("switched tab"); });
}

function startTimer(s) {
    let t = document.getElementById('timer');
    setInterval(() => {
        if(s <= 0) finish("timeout");
        let h = Math.floor(s/3600), m = Math.floor((s%3600)/60), sec = s%60;
        t.innerText = `${h}:${m}:${sec}`; s--;
    }, 1000);
}

window.finish = async (status = "submitted") => {
    let ex = window.activeExam;
    let objScore = 0;
    ex.objs.forEach((o, i) => {
        let selected = document.querySelector(`input[name="ob-${i}"]:checked`)?.value;
        if(selected == o.correct) objScore += parseInt(ex.objMark);
    });
    let thAnswers = Array.from(document.querySelectorAll('.th-ans')).map(ta => ({ id: ta.dataset.id, ans: ta.value }));
    
    await set(ref(db, `subs/${window.activeExamId}_${Date.now()}`), {
        examId: window.activeExamId,
        name: "Student", 
        status: status,
        objScore: objScore,
        theoryAns: thAnswers,
        finalized: false
    });
    alert("Submitted: " + status);
    window.location.href = window.location.pathname;
};

// DASHBOARD HELPERS
window.showScreen = (id) => {
    document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
    document.getElementById(id).classList.remove('hidden');
};
window.showTab = (id) => {
    document.querySelectorAll('.tab').forEach(t => t.classList.add('hidden'));
    document.getElementById(id).classList.remove('hidden');
    if(id === 't-subs') loadSubs();
    if(id === 't-recs') loadRecs();
};
window.toggleD = (id) => document.getElementById(id).classList.toggle('hidden');
let isSignUpMode = false;

window.toggleAuthMode = (isSignUp) => {
    isSignUpMode = isSignUp;
    const header = document.getElementById('auth-header');
    const btn = document.getElementById('auth-btn');
    const toggle = document.getElementById('toggle-text');
    const emailInput = document.getElementById('auth-email');

    if (isSignUpMode) {
        header.innerText = "Create Admin Account";
        btn.innerText = "Register & Enter";
        emailInput.classList.remove('hidden');
        toggle.innerHTML = `Already have an account? <span onclick="toggleAuthMode(false)" style="color:blue; cursor:pointer; font-weight:bold;">Login</span>`;
    } else {
        header.innerText = "Admin Login";
        btn.innerText = "Login";
        emailInput.classList.add('hidden');
        toggle.innerHTML = `No account? <span onclick="toggleAuthMode(true)" style="color:blue; cursor:pointer; font-weight:bold;">Create Account</span>`;
    }
};

window.handleAuth = async () => {
    const user = document.getElementById('auth-user').value.trim();
    const email = document.getElementById('auth-email').value.trim();
    const pass = document.getElementById('auth-pass').value.trim();
    const errorDiv = document.getElementById('auth-error');

    if (!user || !pass || (isSignUpMode && !email)) {
        errorDiv.innerText = "Please fill in all fields.";
        return;
    }

    const adminRef = ref(db, `admins/${user}`);

    try {
        const snapshot = await get(adminRef);

        if (isSignUpMode) {
            // SIGN UP LOGIC
            if (snapshot.exists()) {
                errorDiv.innerText = "Username already taken. Choose another.";
            } else {
                await set(adminRef, {
                    username: user,
                    email: email,
                    password: pass,
                    createdAt: new Date().toISOString()
                });
                alert("Account Created Successfully!");
                document.getElementById('greet').innerText = "Hello, " + user;
                showScreen('p-dash');
            }
        } else {
            // LOGIN LOGIC
            if (snapshot.exists() && snapshot.val().password === pass) {
                document.getElementById('greet').innerText = "Hello, " + user;
                showScreen('p-dash');
            } else {
                errorDiv.innerText = "Invalid Username or Password.";
            }
        }
    } catch (error) {
        console.error(error);
        errorDiv.innerText = "Database error. Check your Firebase Rules.";
    }
};

window.loadSubs = async () => {
    let snap = await get(child(ref(db), 'subs'));
    let cont = document.getElementById('subs-container'); cont.innerHTML = "";
    snap.forEach(doc => {
        let d = doc.val(); if(d.finalized) return;
        let color = d.status === 'submitted' ? 'green' : (d.status === 'timeout' ? 'orange' : 'red');
        let div = document.createElement('div'); div.className = 'sub-card'; div.style.borderColor = color;
        div.innerHTML = `Student - ${d.status}`;
        div.onclick = () => openGrading(doc.key, d);
        cont.appendChild(div);
    });
};

window.openGrading = (key, data) => {
    window.currentSubKey = key; window.currentSubData = data;
    document.getElementById('subs-container').classList.add('hidden');
    document.getElementById('grading-modal').classList.remove('hidden');
    let ui = document.getElementById('grading-ui');
    ui.innerHTML = `<h3>Obj Score: ${data.objScore}</h3>` + data.theoryAns.map(ta => `<p><b>${ta.id}:</b> ${ta.ans}</p>`).join('');
};

window.finalizeGrade = async () => {
    let th = document.getElementById('th-grade').value;
    await update(ref(db, 'subs/' + window.currentSubKey), { theoryScore: th, finalized: true });
    alert("Finalized!"); showTab('t-subs');
};

window.loadRecs = async () => {
    let snap = await get(child(ref(db), 'subs'));
    let body = document.getElementById('rec-body'); body.innerHTML = "";
    snap.forEach(doc => {
        let d = doc.val(); if(!d.finalized) return;
        body.innerHTML += `<tr><td>${d.name}</td><td>${d.objScore}</td><td>${d.theoryScore}</td><td>${parseInt(d.objScore)+parseInt(d.theoryScore)}</td></tr>`;
    });
};