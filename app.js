const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const startBtn = document.getElementById('startBtn');
const registerBtn = document.getElementById('registerBtn');
const statusEl = document.getElementById('status');
const attendanceList = document.getElementById('attendanceList');
const absentList = document.getElementById('absentList');

let students = JSON.parse(localStorage.getItem('students')) || [];
let attendance = JSON.parse(localStorage.getItem('attendance')) || [];
let isModelLoaded = false;

// Load face-api models
async function loadModels() {
    statusEl.textContent = 'Loading models...';
    const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/';
    await faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL);
    await faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL);
    await faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL);
    isModelLoaded = true;
    statusEl.textContent = 'Models loaded. Ready!';
}

// Start camera
startBtn.addEventListener('click', async () => {
    if (!isModelLoaded) await loadModels();
    
    navigator.mediaDevices.getUserMedia({ video: true })
        .then(stream => {
            video.srcObject = stream;
            statusEl.textContent = 'Camera active. Scanning...';
            startBtn.textContent = 'Camera Running';
            startBtn.disabled = true;
            detectFaces();
        })
        .catch(err => {
            statusEl.textContent = 'Camera error: ' + err.message;
        });
});

// Detect faces continuously
async function detectFaces() {
    setInterval(async () => {
        const detections = await faceapi.detectAllFaces(video)
            .withFaceLandmarks()
            .withFaceDescriptors();

        if (detections.length > 0) {
            const detection = detections[0];
            matchFace(detection.descriptor);
        }
    }, 1000);
}

// Match face with registered students
function matchFace(descriptor) {
    if (students.length === 0) {
        statusEl.textContent = 'No students registered';
        return;
    }

    let bestMatch = null;
    let minDistance = 0.6;

    students.forEach(student => {
        const distance = faceapi.euclideanDistance(descriptor, student.descriptor);
        if (distance < minDistance) {
            minDistance = distance;
            bestMatch = student;
        }
    });

    if (bestMatch) {
        markAttendance(bestMatch);
    } else {
        statusEl.textContent = 'Face not recognized';
    }
}

// Mark attendance
function markAttendance(student) {
    const today = new Date().toLocaleDateString();
    const alreadyMarked = attendance.find(a => a.id === student.id && a.date === today);

    if (!alreadyMarked) {
        const record = {
            id: student.id,
            name: student.name,
            date: today,
            time: new Date().toLocaleTimeString()
        };
        attendance.push(record);
        localStorage.setItem('attendance', JSON.stringify(attendance));
        statusEl.textContent = `✅ ${student.name} - Attendance marked!`;
        displayAttendance();
    } else {
        statusEl.textContent = `${student.name} already marked today`;
    }
}

// Register new student
registerBtn.addEventListener('click', async () => {
    const name = document.getElementById('studentName').value;
    const id = document.getElementById('studentId').value;

    if (!name || !id) {
        alert('Enter name and ID');
        return;
    }

    if (!isModelLoaded) await loadModels();

    const detections = await faceapi.detectSingleFace(video)
        .withFaceLandmarks()
        .withFaceDescriptor();

    if (detections) {
        students.push({
            name,
            id,
            descriptor: Array.from(detections.descriptor)
        });
        localStorage.setItem('students', JSON.stringify(students));
        alert(`${name} registered successfully!`);
        document.getElementById('studentName').value = '';
        document.getElementById('studentId').value = '';
    } else {
        alert('No face detected. Try again.');
    }
});

// Display attendance
function displayAttendance() {
    const today = new Date().toLocaleDateString();
    const todayAttendance = attendance.filter(a => a.date === today);
    
    attendanceList.innerHTML = todayAttendance.map(a => `
        <div class="attendance-item">
            <strong>${a.name}</strong> (${a.id})<br>
            <small>${a.time}</small>
        </div>
    `).join('') || '<p style="color:#999">No one yet</p>';

    // Show absent students
    const presentIds = todayAttendance.map(a => a.id);
    const absentStudents = students.filter(s => !presentIds.includes(s.id));
    
    absentList.innerHTML = absentStudents.map(s => `
        <div class="attendance-item" style="border-left-color:#dc3545">
            <strong>${s.name}</strong> (${s.id})
        </div>
    `).join('') || '<p style="color:#999">All present!</p>';
}

displayAttendance();
