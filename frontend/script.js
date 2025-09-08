const API_URL = 'http://localhost:5000/api/auth';
const AI_URL = 'http://localhost:5000/api/ask';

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
const studentQuestion = document.getElementById('student-question');
const askBtn = document.getElementById('ask-btn');
const answerContainer = document.getElementById('answer-container');

let isLoginMode = true;

// Check for existing session on page load
window.addEventListener('load', () => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user'));
    if (token && user) {
        showDashboard(user);
    }
});

// Toggle between Login and Signup forms
toggleLink.addEventListener('click', (e) => {
    e.preventDefault();
    isLoginMode = !isLoginMode;
    if (isLoginMode) {
        submitBtn.textContent = 'Login';
        toggleLink.textContent = 'Signup here';
        document.getElementById('toggle-text').innerHTML = "Don't have an account? <a href='#' id='toggle-link'>Signup here</a>";
        nameInput.style.display = 'none';
        roleSelect.style.display = 'none';
    } else {
        submitBtn.textContent = 'Signup';
        toggleLink.textContent = 'Login here';
        document.getElementById('toggle-text').innerHTML = "Already have an account? <a href='#' id='toggle-link'>Login here</a>";
        nameInput.style.display = 'block';
        roleSelect.style.display = 'block';
    }
});

// Handle form submission (Login or Signup)
authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = emailInput.value;
    const password = passwordInput.value;
    const name = nameInput.value;
    const role = roleSelect.value;
    
    let endpoint = isLoginMode ? `${API_URL}/login` : `${API_URL}/signup`;
    
    const body = isLoginMode ? { email, password } : { name, email, password, role };
    
    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });

        const data = await response.json();
        if (response.ok) {
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            showDashboard(data.user);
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
    
    const token = localStorage.getItem('token');

    try {
        const response = await fetch(AI_URL, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}` // In a real app, you'd protect this route
            },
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