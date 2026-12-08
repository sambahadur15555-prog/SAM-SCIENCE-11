
"use strict";

let DB = {};
let ROUTINE = {};
let RESOURCES = {};
let currentSubject = "";
let currentChapter = 0;
let questions = [];
let questionIndex = 0;
let score = 0;
let answered = 0;

const SUBJECTS = [
    "Biology",
    "Physics",
    "Chemistry",
    "Mathematics",
    "English",
    "Nepali"
];

const $ = id => document.getElementById(id);

function save(key,value) {
    const v = String(value);
    try {
        if (window.SamNative) SamNative.save(key,v);
        else localStorage.setItem(key,v);
    } catch(e) {
        localStorage.setItem(key,v);
    }
}

function read(key) {
    try {
        if (window.SamNative) {
            return SamNative.load(key) || "";
        }
        return localStorage.getItem(key) || "";
    } catch(e) {
        return localStorage.getItem(key) || "";
    }
}

function asset(name) {
    if (window.SamNative) {
        return SamNative.getAsset(name);
    }
    return null;
}


async function loadJSON(name) {
    try {
        if (!window.SamNative) {
            throw new Error(
                "Android database bridge missing. Update MainActivity.java."
            );
        }

        const raw = window.SamNative.getAsset(name);

        if (!raw || !raw.trim()) {
            throw new Error(
                "Missing asset: app/src/main/assets/" + name
            );
        }

        return JSON.parse(raw);

    } catch (error) {
        console.error("DATABASE FILE ERROR:", name, error);
        throw new Error(name + " : " + error.message);
    }
}


async function init() {
    try {
        DB = await loadJSON("content.json");
        ROUTINE = await loadJSON("routine.json");
        RESOURCES = await loadJSON("resources.json");

        renderSubjects();
        renderExams();
        renderRoutine();
        renderResources();
        renderProgress();
        updateConnection();

        window.addEventListener("online",updateConnection);
        window.addEventListener("offline",updateConnection);

    } catch(error) {
        console.error(error);
        document.body.innerHTML =
            `<div style="color:#ff7777;padding:25px">
              <h2>DATABASE ERROR</h2>
              <p>${escapeHTML(error.message)}</p>
              <p>Check all JSON files inside assets.</p>
            </div>`;
    }
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g,c => ({
        "&":"&amp;",
        "<":"&lt;",
        ">":"&gt;",
        '"':"&quot;",
        "'":"&#39;"
    }[c]));
}

function showPage(id) {
    document.querySelectorAll(".page").forEach(p =>
        p.classList.remove("active")
    );

    $(id).classList.add("active");
    window.scrollTo(0,0);

    if(id === "library") renderProgress();
}

function renderSubjects() {
    const html = SUBJECTS.map(s => {
        const count = DB[s].chapters.length;
        return `
        <button class="subject" onclick="openSubject('${s}')">
            <b>${escapeHTML(DB[s].symbol)} / ${s.toUpperCase()}</b>
            <small>${count} currently included chapters</small>
        </button>`;
    }).join("");

    $("subjectGrid").innerHTML = html;
    $("allSubjects").innerHTML = html;
}

function openSubject(s) {
    currentSubject = s;
    const chapters = DB[s].chapters;

    $("chapterContent").innerHTML = `
        <h1>${s.toUpperCase()}</h1>
        <p>CLASS XI / S3 LEARNING MODULE</p>
        ${chapters.map((c,i) => `
            <button class="chapter"
                onclick="openChapter(${i})">
                <small>CHAPTER ${i+1} / ${escapeHTML(c.section || s)}</small>
                <br><b>${escapeHTML(c.title)}</b>
                <br><small>${isDone(s,i) ? "COMPLETED" : "NOT COMPLETED"}</small>
            </button>
        `).join("")}
    `;

    showPage("chapters");
}

function isDone(s,i) {
    return read("done_"+s+"_"+i) === "1";
}

function openChapter(i) {
    currentChapter = i;
    const c = DB[currentSubject].chapters[i];

    $("lessonContent").innerHTML = `
        <h1>${escapeHTML(c.title)}</h1>
        <p>${escapeHTML(currentSubject)} / CHAPTER ${i+1}</p>

        <article class="lesson">
            <h3>LEARNING MATERIAL</h3>
            <p>${escapeHTML(c.lesson)}</p>

            <h3>DIFFICULT WORDS / कठिन शब्द</h3>
            ${(c.terms || []).map(t => `
                <div class="definition">
                    <span class="term">${escapeHTML(t[0])}</span>
                    <br>${escapeHTML(t[1])}
                </div>
            `).join("")}

            <button class="wide" onclick="completeLesson()">
                MARK LESSON COMPLETED
            </button>

            <button class="wide"
                onclick="startQuiz('${currentSubject}',${i})">
                START COMPLETE CHAPTER TEST
            </button>
        </article>
    `;

    showPage("lesson");
}

function completeLesson() {
    save("done_"+currentSubject+"_"+currentChapter,"1");
    alert("Lesson progress saved.");
    renderProgress();
}

function startQuiz(subject,chapter) {
    currentSubject = subject;
    currentChapter = chapter;
    questions = DB[subject].chapters[chapter].questions || [];

    questionIndex = 0;
    score = 0;
    answered = 0;

    $("quizArea").innerHTML = `
        <div class="panel">
            <h2>${escapeHTML(subject)} / CHAPTER EXAM</h2>
            <div id="questionSlot"></div>
        </div>
    `;

    showPage("exam");
    showQuestion();
}

function showQuestion() {
    if(questionIndex >= questions.length) {
        finishQuiz();
        return;
    }

    const q = questions[questionIndex];
    const type = q.type || "MCQ";

    let answerUI = "";

    if(type === "MCQ") {
        answerUI = q.options.map((option,i) => `
            <label>
                <input type="radio" name="answer" value="${i}">
                ${escapeHTML(option)}
            </label>
        `).join("");
    } else {
        answerUI = `
            <p>Write your answer in your notebook, then compare it with the model answer.</p>
            <button class="wide" onclick="revealAnswer()">
                REVEAL MODEL ANSWER
            </button>
            <div id="modelAnswer"></div>
        `;
    }

    $("questionSlot").innerHTML = `
        <div class="question">
            <small>
                ${escapeHTML(type)} QUESTION
                ${questionIndex+1} / ${questions.length}
            </small>

            <h3>${escapeHTML(q.q)}</h3>
            ${answerUI}
            ${type === "MCQ" ? `
                <button class="wide" onclick="submitMCQ()">
                    SUBMIT ANSWER
                </button>
            ` : ""}
        </div>
    `;
}

function submitMCQ() {
    const selected = document.querySelector(
        'input[name="answer"]:checked'
    );

    if(!selected) {
        alert("Select an answer first.");
        return;
    }

    const q = questions[questionIndex];
    const correct = Number(selected.value) === Number(q.answer);

    if(correct) score++;
    answered++;

    $("questionSlot").innerHTML = `
        <div class="question">
            <h2 style="color:${correct ? '#45f3a3' : '#ff7777'}">
                ${correct ? "CORRECT" : "INCORRECT"}
            </h2>
            <p>${escapeHTML(q.why || "")}</p>
            <button class="wide" onclick="nextQuestion()">
                NEXT QUESTION
            </button>
        </div>
    `;
}

function revealAnswer() {
    const q = questions[questionIndex];

    $("modelAnswer").innerHTML = `
        <div class="definition">
            <b>MODEL ANSWER</b>
            <p>${escapeHTML(q.answer || "No answer available.")}</p>
        </div>

        <p>Compare your answer with the model answer.</p>

        <button onclick="selfMark(true)">I UNDERSTOOD</button>
        <button onclick="selfMark(false)">NEED MORE REVISION</button>
    `;
}

function selfMark(understood) {
    if(understood) score++;
    answered++;
    nextQuestion();
}

function nextQuestion() {
    questionIndex++;
    showQuestion();
}

function finishQuiz() {
    const percent = questions.length
        ? Math.round(score/questions.length*100)
        : 0;

    const attempts = Number(read("attempts") || 0)+1;

    save("attempts",attempts);
    save("last_score",percent);
    save("score_"+currentSubject+"_"+currentChapter,percent);

    $("quizArea").innerHTML = `
        <div class="panel">
            <h1>EXAM COMPLETED</h1>
            <div class="result">${score} / ${questions.length}</div>
            <h2>${percent}%</h2>
            <p>Correct or self-marked answers: ${answered}</p>
            <p>Review difficult questions before the next attempt.</p>
            <button class="wide"
                onclick="openSubject('${currentSubject}')">
                RETURN TO CHAPTERS
            </button>
        </div>
    `;

    renderProgress();
}

function renderExams() {
    $("examSubjects").innerHTML = SUBJECTS.map(s => `
        <button class="subject" onclick="openExamSubject('${s}')">
            ${s.toUpperCase()} EXAM
        </button>
    `).join("");
}

function openExamSubject(s) {
    $("quizArea").innerHTML = `
        <div class="panel">
            <h2>${s.toUpperCase()} TESTS</h2>
            ${DB[s].chapters.map((c,i) => `
                <button class="wide"
                    onclick="startQuiz('${s}',${i})">
                    ${escapeHTML(c.title)}
                </button>
            `).join("")}
        </div>
    `;
}

function renderRoutine() {
    const days = Object.keys(ROUTINE.days || {});

    $("routineContent").innerHTML = days.map(day => `
        <div class="panel">
            <h2>${day.toUpperCase()}</h2>
            ${(ROUTINE.days[day] || []).map((p,i) => `
                <div class="definition">
                    <small>${escapeHTML(ROUTINE.periods[i] || "")}</small>
                    <br><b>${escapeHTML(p.subject)}</b>
                    <br><small>${escapeHTML(p.teacher || "")}</small>
                </div>
            `).join("")}
        </div>
    `).join("");
}

function renderResources() {
    $("resourceContent").innerHTML =
        (RESOURCES.items || []).map(r => `
            <div class="panel">
                <h3>${escapeHTML(r.title)}</h3>
                <p>${escapeHTML(r.description)}</p>
                <button class="wide"
                    onclick="openExternal('${r.url}')">
                    OPEN OFFICIAL SOURCE
                </button>
            </div>
        `).join("");
}

function renderProgress() {
    let total = 0;
    let done = 0;

    SUBJECTS.forEach(s => {
        DB[s].chapters.forEach((c,i) => {
            total++;
            if(isDone(s,i)) done++;
        });
    });

    const attempts = Number(read("attempts") || 0);

    $("doneCount").textContent = done;
    $("attemptCount").textContent = attempts;

    $("progressList").innerHTML = `
        <div class="panel">
            <h2>LEARNING RECORD</h2>
            <h1>${done} / ${total}</h1>
            <p>Completed chapters in the currently installed database.</p>
            <p>Quiz attempts: ${attempts}</p>
            <p>Last quiz score: ${read("last_score") || 0}%</p>
            <p>Completion: ${total ? Math.round(done/total*100) : 0}%</p>
        </div>
    `;
}

function openExternal(url) {
    if(window.SamNative) {
        SamNative.openUrl(url);
    } else {
        window.open(url,"_blank");
    }
}

function downloadResource(url,filename) {
    if(window.SamNative) {
        SamNative.download(url,filename);
    } else {
        alert("Download is available in the Android application.");
    }
}

function updateConnection() {
    $("connection").textContent =
        navigator.onLine ? "ONLINE" : "OFFLINE MODE";
}

window.samGoBack = function() {
    const id = document.querySelector(".page.active").id;

    const previous = {
        lesson:"chapters",
        chapters:"subjects",
        subjects:"home",
        exam:"home",
        routine:"home",
        resources:"home",
        library:"home"
    };

    showPage(previous[id] || "home");
};

init();
