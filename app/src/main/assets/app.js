
let DB = {};
let currentSubject = "";
let currentChapter = 0;
let questions = [];
let questionIndex = 0;
let score = 0;

const subjects = [
    "Biology",
    "Chemistry",
    "Physics",
    "Mathematics",
    "English",
    "Nepali"
];

const $ = id => document.getElementById(id);


async function init() {
    try {
        let rawData;

        if (window.SamNative) {
            rawData = SamNative.getContent();
        } else {
            const response = await fetch("content.json");

            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }

            rawData = await response.text();
        }

        if (!rawData) {
            throw new Error("Empty learning database");
        }

        DB = JSON.parse(rawData);

        renderSubjects();
        renderExam();
        renderProgress();

        console.log("SAM SCIENCE DATABASE LOADED");

    } catch (error) {
        console.error("Database error:", error);

        document.body.innerHTML = `
            <div style="
                background:#050c0f;
                color:#ff7777;
                padding:25px;
                font-family:Arial;
            ">
                <h2>DATABASE ERROR</h2>
                <p>${String(error.message)}</p>
                <p>Check content.json and rebuild the APK.</p>
            </div>
        `;
    }
}


function save(key, value) {
    try {
        if (window.SamNative) {
            SamNative.save(key, Number(value));
        } else {
            localStorage.setItem(key, String(value));
        }
    } catch (e) {
        localStorage.setItem(key, String(value));
    }
}

function read(key) {
    try {
        if (window.SamNative) {
            return SamNative.load(key);
        }
        return Number(localStorage.getItem(key) || 0);
    } catch (e) {
        return Number(localStorage.getItem(key) || 0);
    }
}

function showPage(id) {
    document.querySelectorAll(".page").forEach(page => {
        page.classList.remove("active");
    });

    $(id).classList.add("active");
    window.scrollTo(0, 0);

    if (id === "library") renderProgress();
}

function renderSubjects() {
    $("subjectGrid").innerHTML = subjects.map(s => `
        <button onclick="openSubject('${s}')">
            ${DB[s].symbol}<br>${s.toUpperCase()}
        </button>
    `).join("");

    $("allSubjects").innerHTML = subjects.map(s => `
        <button class="subject" onclick="openSubject('${s}')">
            <b>${DB[s].symbol} ${s.toUpperCase()}</b>
            <small>${DB[s].chapters.length} starter chapters</small>
        </button>
    `).join("");
}

function openSubject(s) {
    currentSubject = s;

    $("chapterContent").innerHTML = `
        <h1>${s.toUpperCase()}</h1>
        <p>CLASS XI CHAPTER DATABASE</p>
        ${DB[s].chapters.map((c,i) => `
            <button class="chapter" onclick="openChapter(${i})">
                CHAPTER ${i+1}<br>
                <b>${c.title}</b><br>
                <small>${c.topic}</small>
            </button>
        `).join("")}
    `;

    showPage("chapters");
}

function openChapter(i) {
    currentChapter = i;
    const c = DB[currentSubject].chapters[i];

    $("lessonContent").innerHTML = `
        <h1>${c.title}</h1>
        <p>${c.topic}</p>

        <article class="lesson">
            <h3>CORE LESSON</h3>
            <p>${c.lesson}</p>

            <h3>KEY TERMS / कठिन शब्द</h3>

            ${c.terms.map(t => `
                <div class="definition">
                    <span class="term">${t[0]}</span><br>
                    ${t[1]}
                </div>
            `).join("")}

            <button class="wide"
                onclick="completeLesson()">
                MARK AS COMPLETED
            </button>

            <button class="wide"
                onclick="startQuiz('${currentSubject}',${i})">
                START CHAPTER QUIZ
            </button>
        </article>
    `;

    showPage("lesson");
}

function completeLesson() {
    save(
        "done_" + currentSubject + "_" + currentChapter,
        1
    );

    alert("Lesson completed. Progress saved.");
}

function startQuiz(subject, chapter) {
    currentSubject = subject;
    currentChapter = chapter;

    questions = DB[subject].chapters[chapter].quiz;
    questionIndex = 0;
    score = 0;

    $("quizArea").innerHTML = `
        <div class="panel">
            <h2>${subject.toUpperCase()} EXAM</h2>
            <p>${DB[subject].chapters[chapter].title}</p>
            <div id="questionSlot"></div>
        </div>
    `;

    showPage("exam");
    showQuestion();
}

function showQuestion() {
    if (questionIndex >= questions.length) {
        finishQuiz();
        return;
    }

    const q = questions[questionIndex];

    $("questionSlot").innerHTML = `
        <div class="question">
            <small>
                QUESTION ${questionIndex+1}
                / ${questions.length}
            </small>

            <h3>${q.q}</h3>

            ${q.o.map((option,i) => `
                <label>
                    <input type="radio"
                        name="answer" value="${i}">
                    ${option}
                </label>
            `).join("")}

            <button class="wide" onclick="submitAnswer()">
                SUBMIT ANSWER
            </button>
        </div>
    `;
}

function submitAnswer() {
    const selected = document.querySelector(
        'input[name="answer"]:checked'
    );

    if (!selected) {
        alert("Please select an answer.");
        return;
    }

    const q = questions[questionIndex];
    const correct = Number(selected.value) === q.a;

    if (correct) score++;

    $("questionSlot").innerHTML = `
        <div class="question">
            <h2 style="color:${correct ? '#45f3a3' : '#ff987f'}">
                ${correct ? "CORRECT ANSWER" : "INCORRECT ANSWER"}
            </h2>

            <p>${q.why}</p>

            <button class="wide" onclick="
                questionIndex++;
                showQuestion();
            ">
                ${questionIndex+1 === questions.length
                    ? "VIEW RESULT"
                    : "NEXT QUESTION"}
            </button>
        </div>
    `;
}

function finishQuiz() {
    const percent = Math.round(
        score / questions.length * 100
    );

    save("last_score", percent);
    save("attempts", read("attempts") + 1);

    $("quizArea").innerHTML = `
        <div class="panel">
            <h1>EXAM COMPLETED</h1>
            <h2>${score} / ${questions.length}</h2>
            <h1>${percent}%</h1>
            <p>Review your answers and study again.</p>

            <button class="wide"
                onclick="openSubject(currentSubject)">
                BACK TO CHAPTERS
            </button>
        </div>
    `;

    renderProgress();
}

function renderExam() {
    $("examSubjects").innerHTML = subjects.map(s => `
        <button class="subject"
            onclick="openExamSubject('${s}')">
            ${s.toUpperCase()} QUIZ
        </button>
    `).join("");
}

function openExamSubject(s) {
    currentSubject = s;

    $("quizArea").innerHTML = `
        <div class="panel">
            <h2>${s.toUpperCase()} QUIZZES</h2>

            ${DB[s].chapters.map((c,i) => `
                <button class="wide"
                    onclick="startQuiz('${s}',${i})">
                    ${c.title} - START
                </button>
            `).join("")}
        </div>
    `;
}

function renderProgress() {
    let completed = 0;

    subjects.forEach(s => {
        DB[s].chapters.forEach((c,i) => {
            completed += read("done_" + s + "_" + i);
        });
    });

    $("progressList").innerHTML = `
        <div class="panel">
            <h2>YOUR LEARNING PROGRESS</h2>
            <h1>${completed} COMPLETED</h1>
            <p>Quiz attempts: ${read("attempts")}</p>
            <p>Last quiz score: ${read("last_score")}%</p>
        </div>
    `;
}

function openChatGPT() {
    SamNative.openUrl("https://chatgpt.com/");
}

function openYouTube() {
    SamNative.openUrl("https://www.youtube.com/");
}

window.samGoBack = function() {
    const id = document.querySelector(".page.active").id;

    if (id === "lesson") showPage("chapters");
    else if (id === "chapters") showPage("subjects");
    else showPage("home");
};

init();
          
