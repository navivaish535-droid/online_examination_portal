// ExamPortal frontend demo. Data is saved in this browser using localStorage.
// Do not use this demo authentication for real accounts or sensitive data.

const STORAGE = {
  users: "examportal_users_v1",
  results: "examportal_results_v1",
  questions: "examportal_questions_v1"
};

const defaultExams = [
  {id:"web", title:"Web Development Basics", subject:"HTML, CSS & JavaScript", duration:20, description:"Test your understanding of the core technologies used to build websites.", questions:[
    {q:"What does HTML stand for?",o:["Hyper Text Markup Language","High Text Machine Language","Hyper Tool Multi Language","Home Text Markup Language"],a:0},
    {q:"Which language is used to style web pages?",o:["Python","CSS","Java","C++"],a:1},
    {q:"Which language adds interactivity to a web page?",o:["HTML","CSS","JavaScript","SQL"],a:2},
    {q:"Which HTML tag creates a paragraph?",o:["<h1>","<p>","<div>","<br>"],a:1},
    {q:"Which symbol selects an ID in CSS?",o:[".","#","*","&"],a:1},
    {q:"Which HTML tag creates a hyperlink?",o:["<link>","<a>","<href>","<url>"],a:1},
    {q:"Which method writes a message to the browser console?",o:["print()","console.log()","display()","output()"],a:1},
    {q:"Which language is commonly used to query relational databases?",o:["HTML","CSS","SQL","XML"],a:2},
    {q:"Which keyword can declare a block-scoped variable?",o:["let","int","define","number"],a:0},
    {q:"Which HTML tag displays an image?",o:["<image>","<img>","<pic>","<src>"],a:1}
  ]},
  {id:"python", title:"Python Fundamentals", subject:"Programming", duration:15, description:"Check your knowledge of Python syntax and basic programming.", questions:[
    {q:"Which keyword defines a function in Python?",o:["function","def","fun","define"],a:1},
    {q:"Which data type stores True or False?",o:["str","int","bool","list"],a:2},
    {q:"What is the output of len('exam')?",o:["3","4","5","Error"],a:1},
    {q:"Which brackets create a Python list?",o:["{}","()","[]","<>"],a:2},
    {q:"Which symbol starts a comment in Python?",o:["//","#","/*","--"],a:1}
  ]},
  {id:"sql", title:"SQL Essentials", subject:"Database", duration:15, description:"Practise basic SQL statements and database concepts.", questions:[
    {q:"Which SQL command retrieves data?",o:["GET","SELECT","OPEN","FETCHALL"],a:1},
    {q:"Which clause filters rows?",o:["ORDER BY","GROUP BY","WHERE","JOIN"],a:2},
    {q:"Which command adds a new row?",o:["INSERT","UPDATE","ALTER","CREATE"],a:0},
    {q:"Which key uniquely identifies a row?",o:["Foreign key","Primary key","Duplicate key","Sort key"],a:1},
    {q:"Which command changes existing rows?",o:["CHANGE","MODIFY","UPDATE","REPLACE TABLE"],a:2}
  ]}
];

let users = readStore(STORAGE.users, []);
let results = readStore(STORAGE.results, []);
let exams = readStore(STORAGE.questions, defaultExams);
let currentUser = null;
let selectedExamId = null;
let activeExam = null;
let activeQuestion = 0;
let selectedAnswers = [];
let markedForReview = [];
let secondsLeft = 0;
let timerHandle = null;
let editingQuestion = null;
let toastHandle = null;

// Demo administrator account. For real applications, use secure backend authentication.
if (!users.some(u => u.email === "admin@examportal.demo")) {
  users.push({name:"Demo Admin",email:"admin@examportal.demo",password:"Admin123!",role:"admin"});
  writeStore(STORAGE.users, users);
}

function readStore(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch {
    return fallback;
  }
}
function writeStore(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}
function safeText(value) {
  return String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastHandle);
  toastHandle = setTimeout(() => toast.classList.remove("show"), 2600);
}
function toggleMenu() {
  document.getElementById("mainNav").classList.toggle("open");
}
function navigate(pageId) {
  const protectedPages = ["dashboard","profile","instructions","exam","results","leaderboard","certificate","admin"];
  if (protectedPages.includes(pageId) && !currentUser) {
    showToast("Please sign in first.");
    pageId = "signin";
  }
  if (pageId === "admin" && currentUser?.role !== "admin") {
    showToast("Admin access only.");
    pageId = "dashboard";
  }
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  const page = document.getElementById(pageId);
  if (!page) return;
  page.classList.add("active");
  document.querySelectorAll(".nav-link").forEach(btn => btn.classList.toggle("active", btn.dataset.page === pageId));
  document.getElementById("mainNav").classList.remove("open");
  if (pageId === "dashboard") renderDashboard();
  if (pageId === "courses") renderCourses();
  if (pageId === "exams") renderExamCatalog();
  if (pageId === "results") renderResults();
  if (pageId === "leaderboard") renderLeaderboard();
  if (pageId === "profile") loadProfile();
  if (pageId === "admin") renderAdmin();
}
function updateHeader() {
  document.getElementById("authActions").classList.toggle("hidden", !!currentUser);
  document.getElementById("userActions").classList.toggle("hidden", !currentUser);
  document.getElementById("navUser").textContent = currentUser ? currentUser.name : "";
  let adminBtn = document.getElementById("adminNavButton");
  if (currentUser?.role === "admin") {
    if (!adminBtn) {
      adminBtn = document.createElement("button");
      adminBtn.id = "adminNavButton";
      adminBtn.className = "nav-link";
      adminBtn.textContent = "Admin";
      adminBtn.onclick = () => navigate("admin");
      document.getElementById("mainNav").appendChild(adminBtn);
    }
  } else if (adminBtn) adminBtn.remove();
}
function signUp(event) {
  event.preventDefault();
  const name = document.getElementById("signupName").value.trim();
  const email = document.getElementById("signupEmail").value.trim().toLowerCase();
  const password = document.getElementById("signupPassword").value;
  if (name.length < 2) return showToast("Please enter your full name.");
  if (password.length < 6) return showToast("Password must be at least 6 characters.");
  if (users.some(u => u.email === email)) return showToast("This email is already registered.");
  users.push({name,email,password,role:"student"});
  writeStore(STORAGE.users, users);
  event.target.reset();
  showToast("Account created. Please sign in.");
  navigate("signin");
}
function signIn(event) {
  event.preventDefault();
  const email = document.getElementById("signinEmail").value.trim().toLowerCase();
  const password = document.getElementById("signinPassword").value;
  const user = users.find(u => u.email === email && u.password === password);
  if (!user) return showToast("Incorrect email or password.");
  currentUser = user;
  event.target.reset();
  updateHeader();
  showToast("Signed in successfully.");
  navigate(user.role === "admin" ? "admin" : "dashboard");
}
function logout() {
  clearInterval(timerHandle);
  currentUser = null;
  activeExam = null;
  updateHeader();
  showToast("You have signed out.");
  navigate("home");
}
function startFromHome() {
  if (!currentUser) return navigate("signin");
  navigate("exams");
}
function renderCourses() {
  const courses = [
    ["Web Development","HTML, CSS and JavaScript fundamentals.","web"],
    ["Python Programming","Variables, data types and functions.","python"],
    ["Database Basics","SQL queries and relational database concepts.","sql"]
  ];
  document.getElementById("courseGrid").innerHTML = courses.map(c => `
    <article class="feature-card"><span class="feature-number">LEARNING PATH</span><h3>${c[0]}</h3><p>${c[1]}</p>
    <button class="text-button" onclick="openExam('${c[2]}')">Practise this topic →</button></article>`).join("");
}
function renderExamCatalog() {
  document.getElementById("examCatalog").innerHTML = exams.map(exam => `
    <article class="feature-card"><span class="feature-number">${safeText(exam.subject)}</span>
    <h3>${safeText(exam.title)}</h3><p>${safeText(exam.description || "Test your knowledge with this assessment.")}</p>
    <p><strong>${exam.questions.length} questions</strong> · ${exam.duration} minutes</p>
    <button class="btn btn-primary" onclick="openExam('${exam.id}')">View instructions</button></article>`).join("");
}
function openExam(id) {
  if (!currentUser) return navigate("signin");
  selectedExamId = id;
  const exam = exams.find(e => e.id === id);
  if (!exam) return showToast("Exam not found.");
  document.getElementById("instructionTitle").textContent = exam.title;
  document.getElementById("instructionMeta").textContent = `${exam.questions.length} questions · ${exam.duration} minutes · ${exam.questions.length} total marks`;
  navigate("instructions");
}
function beginSelectedExam() {
  activeExam = exams.find(e => e.id === selectedExamId);
  if (!activeExam || !activeExam.questions.length) return showToast("This exam has no questions yet.");
  activeExam = JSON.parse(JSON.stringify(activeExam));
  // Shuffle question order for each attempt.
  for (let i = activeExam.questions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [activeExam.questions[i], activeExam.questions[j]] = [activeExam.questions[j], activeExam.questions[i]];
  }
  activeQuestion = 0;
  selectedAnswers = new Array(activeExam.questions.length).fill(null);
  markedForReview = new Array(activeExam.questions.length).fill(false);
  secondsLeft = activeExam.duration * 60;
  document.getElementById("examTitle").textContent = activeExam.title;
  document.getElementById("timer").textContent = formatTime(secondsLeft);
  navigate("exam");
  renderQuestion();
  clearInterval(timerHandle);
  timerHandle = setInterval(() => {
    secondsLeft--;
    document.getElementById("timer").textContent = formatTime(Math.max(0, secondsLeft));
    if (secondsLeft <= 0) {
      clearInterval(timerHandle);
      submitExam(true);
    }
  }, 1000);
}
function formatTime(seconds) {
  return `${String(Math.floor(seconds/60)).padStart(2,"0")}:${String(seconds%60).padStart(2,"0")}`;
}
function renderQuestion() {
  const q = activeExam.questions[activeQuestion];
  document.getElementById("questionCount").textContent = `Question ${activeQuestion+1} of ${activeExam.questions.length}`;
  document.getElementById("answeredCount").textContent = `${selectedAnswers.filter(a => a !== null).length} answered`;
  document.getElementById("questionText").textContent = q.q;
  document.getElementById("examProgress").style.width = `${((activeQuestion+1)/activeExam.questions.length)*100}%`;
  document.getElementById("answerOptions").innerHTML = q.o.map((option,i) => `
    <label class="answer-option ${selectedAnswers[activeQuestion]===i?"selected":""}">
      <input type="radio" name="examAnswer" value="${i}" ${selectedAnswers[activeQuestion]===i?"checked":""}>
      <span>${String.fromCharCode(65+i)}.</span> ${safeText(option)}
    </label>`).join("");
  document.querySelectorAll('input[name="examAnswer"]').forEach(input => {
    input.addEventListener("change", () => {
      selectedAnswers[activeQuestion] = Number(input.value);
      renderQuestion();
    });
  });
  document.getElementById("questionPalette").innerHTML = activeExam.questions.map((_,i) => `
    <button class="${selectedAnswers[i]!==null?"done":""} ${markedForReview[i]?"review":""} ${i===activeQuestion?"current":""}" onclick="jumpQuestion(${i})">${i+1}</button>`).join("");
}
function toggleReview() {
  markedForReview[activeQuestion] = !markedForReview[activeQuestion];
  renderQuestion();
  showToast(markedForReview[activeQuestion] ? "Question marked for review." : "Review mark removed.");
}
function moveQuestion(direction) {
  const next = activeQuestion + direction;
  if (next < 0 || next >= activeExam.questions.length) return;
  activeQuestion = next;
  renderQuestion();
}
function jumpQuestion(index) {
  activeQuestion = index;
  renderQuestion();
}
function submitExam(autoSubmitted) {
  if (!activeExam) return;
  if (!autoSubmitted && !confirm("Submit your exam now? You cannot change your answers after submission.")) return;
  clearInterval(timerHandle);
  // Marking scheme: +1 for correct, -0.25 for incorrect, 0 for unanswered.
  let score = 0;
  activeExam.questions.forEach((q,i) => {
    if (selectedAnswers[i] === q.a) score += 1;
    else if (selectedAnswers[i] !== null) score -= 0.25;
  });
  score = Math.max(0, score);
  const total = activeExam.questions.length;
  const percentage = Math.round((score/total)*100);
  const result = {
    id: Date.now(), email: currentUser.email, name: currentUser.name,
    examId: activeExam.id, examTitle: activeExam.title, score: Number(score.toFixed(2)), total,
    percentage, passed: percentage >= 50, date: new Date().toISOString(),
    reviewCount: markedForReview.filter(Boolean).length
  };
  results.push(result);
  writeStore(STORAGE.results, results);
  activeExam = null;
  renderResult(result, autoSubmitted);
}
function renderResult(result, autoSubmitted) {
  const page = document.getElementById("results");
  const recent = document.getElementById("dashboardRecent");
  showToast(autoSubmitted ? "Time is up. Your exam was submitted." : "Exam submitted successfully.");
  // Display the just-completed attempt in the result history and dashboard.
  navigate("results");
  const note = document.createElement("div");
  note.className = "info-strip";
  note.textContent = `Latest result: ${result.score}/${result.total} (${result.percentage}%). ${result.passed?"Passed":"Not passed"}.`;
  page.querySelector(".content-panel").prepend(note);
}
function userResults() {
  return results.filter(r => r.email === currentUser?.email).sort((a,b) => new Date(b.date)-new Date(a.date));
}
function renderResults() {
  const rows = userResults();
  document.getElementById("resultsTable").innerHTML = rows.length ? `
    <div class="table-wrap"><table><thead><tr><th>Exam</th><th>Score</th><th>Percentage</th><th>Status</th><th>Date</th><th>Certificate</th></tr></thead><tbody>
    ${rows.map(r=>`<tr><td>${safeText(r.examTitle)}</td><td>${r.score}/${r.total}</td><td>${r.percentage}%</td><td class="${r.passed?"status-pass":"status-fail"}">${r.passed?"Passed":"Not passed"}</td><td>${new Date(r.date).toLocaleDateString()}</td><td>${r.passed?`<button class="btn small-action" onclick="showCertificate(${r.id})">View</button>`:"—"}</td></tr>`).join("")}
    </tbody></table></div>` : `<p class="muted">You have not completed an exam yet. <button class="inline-link" onclick="navigate('exams')">Browse exams</button></p>`;
}
function renderDashboard() {
  const rows = userResults();
  const avg = rows.length ? Math.round(rows.reduce((sum,r)=>sum+r.percentage,0)/rows.length) : 0;
  document.getElementById("dashboardGreeting").textContent = `Hello, ${currentUser.name}`;
  document.getElementById("dashAttempts").textContent = rows.length;
  document.getElementById("dashAverage").textContent = `${avg}%`;
  document.getElementById("dashPassed").textContent = rows.filter(r=>r.passed).length;
  document.getElementById("dashboardRecent").innerHTML = rows.length
    ? rows.slice(0,5).map(r=>`<div class="question-admin-row"><div><strong>${safeText(r.examTitle)}</strong><p>${new Date(r.date).toLocaleString()}</p></div><strong>${r.percentage}%</strong></div>`).join("")
    : `<p class="muted">No attempts yet. Browse an exam to get started.</p>`;
}
function renderLeaderboard() {
  const bestByUser = new Map();
  results.forEach(r => {
    const old = bestByUser.get(r.email);
    if (!old || r.percentage > old.percentage) bestByUser.set(r.email,r);
  });
  const rows = [...bestByUser.values()].sort((a,b)=>b.percentage-a.percentage).slice(0,20);
  document.getElementById("leaderboardTable").innerHTML = rows.length ? `
    <div class="table-wrap"><table><thead><tr><th>Rank</th><th>Student</th><th>Best exam</th><th>Score</th></tr></thead><tbody>
    ${rows.map((r,i)=>`<tr><td>#${i+1}</td><td>${safeText(r.name)}</td><td>${safeText(r.examTitle)}</td><td><strong>${r.percentage}%</strong></td></tr>`).join("")}
    </tbody></table></div>` : `<p class="muted">No scores have been recorded yet.</p>`;
}
function showCertificate(resultId) {
  const result = results.find(r => r.id === resultId && r.email === currentUser.email);
  if (!result || !result.passed) return showToast("Certificate is available for passed exams only.");
  document.getElementById("certName").textContent = result.name;
  document.getElementById("certExam").textContent = result.examTitle;
  document.getElementById("certScore").textContent = `${result.percentage}%`;
  document.getElementById("certDate").textContent = new Date(result.date).toLocaleDateString();
  navigate("certificate");
}
function loadProfile() {
  document.getElementById("profileName").value = currentUser.name;
  document.getElementById("profileEmail").value = currentUser.email;
}
function saveProfile(event) {
  event.preventDefault();
  const name = document.getElementById("profileName").value.trim();
  const email = document.getElementById("profileEmail").value.trim().toLowerCase();
  if (users.some(u => u.email === email && u.email !== currentUser.email)) return showToast("That email is already in use.");
  const oldEmail = currentUser.email;
  users = users.map(u => u.email === oldEmail ? {...u,name,email} : u);
  results = results.map(r => r.email === oldEmail ? {...r,email,name} : r);
  currentUser = users.find(u => u.email === email);
  writeStore(STORAGE.users,users);
  writeStore(STORAGE.results,results);
  updateHeader();
  renderDashboard();
  showToast("Profile updated.");
}
function renderAdmin() {
  document.getElementById("adminExamSelect").innerHTML = exams.map(e=>`<option value="${e.id}">${safeText(e.title)}</option>`).join("");
  const all = exams.flatMap(exam=>exam.questions.map((q,index)=>({exam,index,q})));
  document.getElementById("adminQuestionList").innerHTML = all.length ? all.map(item=>`
    <div class="question-admin-row"><div><strong>${safeText(item.exam.title)}</strong><p>${safeText(item.q.q)}</p></div>
    <div><button class="btn small-action" onclick="editQuestion('${item.exam.id}',${item.index})">Edit</button>
    <button class="btn small-action" onclick="deleteQuestion('${item.exam.id}',${item.index})">Delete</button></div></div>`).join("") : `<p class="muted">No questions available.</p>`;
}
function saveQuestion(event) {
  event.preventDefault();
  const exam = exams.find(e=>e.id===document.getElementById("adminExamSelect").value);
  if (!exam) return showToast("Select an exam.");
  const question = {
    q:document.getElementById("adminQuestion").value.trim(),
    o:[0,1,2,3].map(i=>document.getElementById(`opt${i}`).value.trim()),
    a:Number(document.getElementById("adminCorrect").value)
  };
  if (!question.q || question.o.some(o=>!o)) return showToast("Complete all question fields.");
  if (editingQuestion) {
    const target = exams.find(e=>e.id===editingQuestion.examId);
    target.questions[editingQuestion.index] = question;
  } else {
    exam.questions.push(question);
  }
  writeStore(STORAGE.questions,exams);
  resetQuestionForm();
  renderAdmin();
  showToast("Question saved.");
}
function editQuestion(examId,index) {
  const exam = exams.find(e=>e.id===examId);
  const q = exam.questions[index];
  editingQuestion = {examId,index};
  document.getElementById("questionFormTitle").textContent = "Edit question";
  document.getElementById("adminExamSelect").value = examId;
  document.getElementById("adminQuestion").value = q.q;
  q.o.forEach((o,i)=>document.getElementById(`opt${i}`).value=o);
  document.getElementById("adminCorrect").value = q.a;
  window.scrollTo({top:0,behavior:"smooth"});
}
function deleteQuestion(examId,index) {
  const exam = exams.find(e=>e.id===examId);
  if (!confirm("Delete this question?")) return;
  exam.questions.splice(index,1);
  writeStore(STORAGE.questions,exams);
  renderAdmin();
  showToast("Question deleted.");
}
function resetQuestionForm() {
  editingQuestion = null;
  document.getElementById("adminQuestionForm").reset();
  document.getElementById("questionFormTitle").textContent = "Add a question";
}
function sendContact(event) {
  event.preventDefault();
  event.target.reset();
  showToast("Thanks! This demo form does not send email.");
}

// Initialize public pages and header state.
updateHeader();
renderCourses();
renderExamCatalog();
