const API_AUTH_URL = 'http://localhost:5000/api/auth';
const API_MATERIALS_URL = 'http://localhost:5000/api/materials';
const API_ASSIGNMENTS_URL = 'http://localhost:5000/api/assignments';
const API_ASK_URL = 'http://localhost:5000/api/ask';
const API_QUIZ_GEN_URL = 'http://localhost:5000/api/quiz-gen';

// Get DOM elements
const authSection = document.getElementById('auth-section');
const dashboardSection = document.getElementById('dashboard-section');
const authForm = document.getElementById('auth-form');
const submitBtn = document.getElementById('submit-btn');
const toggleLink = document.getElementById('toggle-link');
const nameInput = document.getElementById('name');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const roleSelect = document.getElementById('role');
const userNameSpan = document.getElementById('user-name');
const dashboardHeader = document.getElementById('dashboard-header');
const studentContent = document.getElementById('student-content');
const teacherContent = document.getElementById('teacher-content');
const logoutBtn = document.getElementById('logout-btn');

// Student Content
const studentQuestion = document.getElementById('student-question');
const askBtn = document.getElementById('ask-btn');
const answerContainer = document.getElementById('answer-container');
const materialsList = document.getElementById('materials-list');
const assignmentsList = document.getElementById('assignments-list');

// Teacher Content
const createMaterialForm = document.getElementById('create-material-form');
const createAssignmentForm = document.getElementById('create-assignment-form');
const quizTopicInput = document.getElementById('quiz-topic-input');
const generateQuizBtn = document.getElementById('generate-quiz-btn');
const generatedQuizContainer = document.getElementById('generated-quiz-container');
const materialsTableBody = document.getElementById('materials-table-body');
const assignmentsTableBody = document.getElementById('assignments-table-body');

let isLoginMode = true;

// Check for existing session on page load
window.addEventListener('load', () => {
    const user = JSON.parse(localStorage.getItem('user'));
    if (user) {
        showDashboard(user);
        fetchMaterialsAndAssignments();
    }
});

// Toggle between Login and Signup forms
document.addEventListener('click', (e) => {
    if (e.target.id === 'toggle-link') {
        e.preventDefault();
        isLoginMode = !isLoginMode;
        if (isLoginMode) {
            submitBtn.textContent = 'Login';
            document.getElementById('toggle-text').innerHTML = "Don't have an account? <a href='#' id='toggle-link'>Signup here</a>";
            nameInput.style.display = 'none';
            roleSelect.style.display = 'none';
        } else {
            submitBtn.textContent = 'Signup';
            document.getElementById('toggle-text').innerHTML = "Already have an account? <a href='#' id='toggle-link'>Login here</a>";
            nameInput.style.display = 'block';
            roleSelect.style.display = 'block';
        }
    }
});

// Handle form submission (Login or Signup)
authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = emailInput.value;
    const password = passwordInput.value;
    const name = nameInput.value;
    const role = roleSelect.value;
    let endpoint = isLoginMode ? `${API_AUTH_URL}/login` : `${API_AUTH_URL}/signup`;
    const body = isLoginMode ? { email, password } : { name, email, password, role };
    
    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const data = await response.json();
        if (response.ok) {
            localStorage.setItem('user', JSON.stringify(data.user));
            showDashboard(data.user);
            fetchMaterialsAndAssignments();
        } else {
            alert(data.msg || 'Authentication failed');
        }
    } catch (error) {
        console.error('Error:', error);
        alert('An error occurred. Check the server.');
    }
});

// Handle logout
logoutBtn.addEventListener('click', () => {
    localStorage.clear();
    location.reload();
});

// Handle AI question submission
askBtn.addEventListener('click', async () => {
    const question = studentQuestion.value;
    if (!question) return;
    askBtn.textContent = 'Thinking...';
    answerContainer.textContent = '';
    try {
        const response = await fetch(API_ASK_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ question })
        });
        const data = await response.json();
        if (response.ok) {
            answerContainer.textContent = data.answer;
        } else {
            answerContainer.textContent = 'Error: ' + data.error;
        }
    } catch (error) {
        console.error('Error:', error);
        answerContainer.textContent = 'An error occurred. Please try again.';
    } finally {
        askBtn.textContent = 'Ask';
    }
});

// Handle Teacher create material submission
createMaterialForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('material-title').value;
    const description = document.getElementById('material-description').value;
    const type = document.getElementById('material-type').value;
    const content = document.getElementById('material-content').value;
    const user = JSON.parse(localStorage.getItem('user'));
    
    const body = { title, description, type, content, uploadedBy: user.name };
    try {
        const response = await fetch(API_MATERIALS_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        if (response.ok) {
            alert('Material created successfully!');
            createMaterialForm.reset();
            fetchMaterialsAndAssignments();
        } else {
            alert('Failed to create material.');
        }
    } catch (error) {
        console.error('Error:', error);
    }
});

// Handle Teacher create assignment submission
createAssignmentForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('assignment-title').value;
    const description = document.getElementById('assignment-description').value;
    const questions = quizQuestions; // Use questions from the quiz generator
    const user = JSON.parse(localStorage.getItem('user'));
    
    if (questions.length === 0) {
        alert("Please generate or add questions first.");
        return;
    }
    
    const body = { title, description, questions, createdBy: user.name };
    try {
        const response = await fetch(API_ASSIGNMENTS_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        if (response.ok) {
            alert('Assignment created successfully!');
            createAssignmentForm.reset();
            generatedQuizContainer.innerHTML = '';
            quizQuestions = [];
            fetchMaterialsAndAssignments();
        } else {
            alert('Failed to create assignment.');
        }
    } catch (error) {
        console.error('Error:', error);
    }
});

let quizQuestions = [];
generateQuizBtn.addEventListener('click', async () => {
    const topic = quizTopicInput.value;
    if (!topic) return;
    generateQuizBtn.textContent = 'Generating...';
    try {
        const response = await fetch(API_QUIZ_GEN_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ topic })
        });
        const data = await response.json();
        if (response.ok) {
            quizQuestions = data.quiz;
            renderGeneratedQuiz(quizQuestions);
        } else {
            alert('Failed to generate quiz: ' + data.error);
        }
    } catch (error) {
        console.error('Error:', error);
        alert('An error occurred. Please try again.');
    } finally {
        generateQuizBtn.textContent = 'Generate Quiz';
    }
});

function renderGeneratedQuiz(questions) {
    generatedQuizContainer.innerHTML = '<h3>Generated Questions:</h3>';
    questions.forEach((q, index) => {
        const qDiv = document.createElement('div');
        qDiv.className = 'quiz-question';
        let optionsHTML = '';
        if (q.options) {
            optionsHTML = q.options.map((option, i) => `
                <div>${String.fromCharCode(65 + i)}) ${option}</div>
            `).join('');
        }
        qDiv.innerHTML = `
            <h4>Question ${index + 1}</h4>
            <p>${q.question}</p>
            ${optionsHTML}
            <div class="correct-answer">Correct Answer: ${q.answer}</div>
        `;
        generatedQuizContainer.appendChild(qDiv);
    });
}

// Fetch all materials and assignments and render them
async function fetchMaterialsAndAssignments() {
    try {
        const materialsResponse = await fetch(API_MATERIALS_URL);
        const materialsData = await materialsResponse.json();
        renderMaterials(materialsData);

        const assignmentsResponse = await fetch(API_ASSIGNMENTS_URL);
        const assignmentsData = await assignmentsResponse.json();
        renderAssignments(assignmentsData);
    } catch (error) {
        console.error('Failed to fetch data:', error);
    }
}

function renderMaterials(materialsData) {
    materialsTableBody.innerHTML = '';
    materialsData.forEach(m => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${m.title}</td>
            <td>${m.type}</td>
            <td>${m.uploadedBy}</td>
            <td><a href="${m.content}" target="_blank">View</a></td>
        `;
        materialsTableBody.appendChild(row);
    });
}

function renderAssignments(assignmentsData) {
    assignmentsTableBody.innerHTML = '';
    assignmentsData.forEach(a => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${a.title}</td>
            <td>${a.questions.length}</td>
            <td>${a.createdBy}</td>
            <td><button class="attempt-btn" data-id="${a.id}">Attempt</button></td>
        `;
        assignmentsTableBody.appendChild(row);
    });
}

// Show the dashboard based on user role
function showDashboard(user) {
    authSection.style.display = 'none';
    dashboardSection.style.display = 'block';
    userNameSpan.textContent = user.name;
    dashboardHeader.textContent = user.role === 'teacher' ? 'Teacher Dashboard' : 'Student Dashboard';
    
    if (user.role === 'student') {
        studentContent.style.display = 'block';
        teacherContent.style.display = 'none';
    } else {
        studentContent.style.display = 'none';
        teacherContent.style.display = 'block';
    }
}

// Attempt quiz logic
document.addEventListener('click', async (e) => {
    if (e.target.classList.contains('attempt-btn')) {
        const assignmentId = e.target.dataset.id;
        const assignment = assignments.find(a => a.id === parseInt(assignmentId));
        if (assignment) {
            renderQuiz(assignment);
        }
    }
});

function renderQuiz(assignment) {
    const quizDiv = document.createElement('div');
    quizDiv.innerHTML = `<h3>${assignment.title}</h3><p>${assignment.description}</p>`;
    const answers = [];
    assignment.questions.forEach((q, index) => {
        const qDiv = document.createElement('div');
        qDiv.innerHTML = `
            <h4>Question ${index + 1}: ${q.question}</h4>
            <input type="text" data-q-index="${index}" placeholder="Your answer...">
        `;
        quizDiv.appendChild(qDiv);
        answers.push('');
    });
    const submitBtn = document.createElement('button');
    submitBtn.textContent = 'Submit Quiz';
    submitBtn.addEventListener('click', async () => {
        const allAnswers = Array.from(document.querySelectorAll('[data-q-index]')).map(input => input.value);
        const user = JSON.parse(localStorage.getItem('user'));
        const body = { studentId: user.id, answers: allAnswers };
        const response = await fetch(`${API_ASSIGNMENTS_URL}/${assignment.id}/submit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const data = await response.json();
        if (response.ok) {
            alert(`Quiz submitted! Your score: ${data.score}/${data.totalQuestions}`);
            // Simple way to refresh the view to get back to the dashboard
            location.reload(); 
        } else {
            alert('Failed to submit quiz.');
        }
    });
    quizDiv.appendChild(submitBtn);
    
    // Replace the main student content with the quiz form
    studentContent.innerHTML = '';
    studentContent.appendChild(quizDiv);
}