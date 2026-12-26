 require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const path = require('path');

const app = express();

// MongoDB connection

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  throw new Error("MONGODB_URI is missing in .env file");
}

mongoose.connect(MONGODB_URI)
  .then(() => console.log('✅ MongoDB connected successfully'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// const MONGODB_URI = process.env.MONGODB_URI
// //  || 'mongodb://localhost:27017/faculty_daily_abstract';

// mongoose.connect(MONGODB_URI, {
//   useNewUrlParser: true,
//   useUnifiedTopology: true
// })
// .then(() => console.log('✅ MongoDB connected successfully'))
// .catch(err => console.error('❌ MongoDB connection error:', err));

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static('public'));

// EJS configuration
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Session configuration

app.use(session({
  secret: 'faculty-daily-abstract-secret-2025',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: MONGODB_URI,
    collectionName: 'sessions'
  })
}));

// GLOBAL DATA STORAGE
let abstractsData = [];
let usersData = [
  {
    id: 'admin-001',
    name: 'Admin User',
    email: 'admin@college.com',
    facultyId: 'ADMIN001',
    password: 'admin123',
    role: 'admin',
    department: 'ADMINISTRATION',
    createdAt: new Date()
  }
];

// 🔥 CHAT SYSTEM - Global storage
let chatMessages = [];

// Middleware to check if user is admin
const isAdmin = (req, res, next) => {
  if (req.session.user && req.session.user.role === 'admin') {
    next();
  } else {
    res.status(403).render('error', {
      error: 'Access denied. Admin privileges required.',
      user: req.session.user
    });
  }
};

// Middleware to check if user is logged in
const isAuthenticated = (req, res, next) => {
  if (req.session.user) {
    next();
  } else {
    res.redirect('/login');
  }
};

// Routes
app.get('/', (req, res) => {
  if (req.session.user) {
    res.redirect('/dashboard');
  } else {
    res.redirect('/login');
  }
});

app.get('/login', (req, res) => {
  if (req.session.user) {
    return res.redirect('/dashboard');
  }
  res.render('login', { error: null });
});

app.post('/login', (req, res) => {
  const { email, password } = req.body;
  
  // Check admin login
  if (email === 'admin@college.com' && password === 'admin123') {
    req.session.user = usersData[0];
    console.log('👑 Admin logged in:', usersData[0].name);
    return res.redirect('/dashboard');
  }
  
  // Faculty login (auto-create if not exists)
  let facultyUser = usersData.find(user => user.email === email);
  
  if (!facultyUser) {
    facultyUser = {
      id: 'faculty-' + Date.now(),
      name: "Faculty Member " + Math.floor(1000 + Math.random() * 9000),
      email: email,
      facultyId: "FAC" + Math.floor(1000 + Math.random() * 9000),
      role: 'faculty',
      department: 'INFORMATION TECHNOLOGY',
      createdAt: new Date()
    };
    usersData.push(facultyUser);
    console.log('👨‍🏫 New faculty created:', facultyUser.name);
  }
  
  req.session.user = facultyUser;
  console.log('👨‍🏫 Faculty logged in:', facultyUser.name);
  res.redirect('/dashboard');
});

app.get('/signup', (req, res) => {
  if (req.session.user) {
    return res.redirect('/dashboard');
  }
  res.render('signup', { error: null });
});

app.post('/signup', (req, res) => {
  const { name, email, facultyId, password, confirmPassword } = req.body;
  
  if (password !== confirmPassword) {
    return res.render('signup', { error: 'Passwords do not match' });
  }
  
  const userExists = usersData.find(user => user.email === email || user.facultyId === facultyId);
  if (userExists) {
    return res.render('signup', { error: 'User with this email or faculty ID already exists' });
  }
  
  const newUser = {
    id: 'user-' + Date.now(),
    name: name,
    email: email,
    facultyId: facultyId,
    password: password,
    role: 'faculty',
    department: 'INFORMATION TECHNOLOGY',
    createdAt: new Date()
  };
  
  usersData.push(newUser);
  req.session.user = newUser;
  
  console.log('👨‍🏫 New faculty registered:', newUser.name);
  res.redirect('/dashboard');
});

app.get('/dashboard', isAuthenticated, (req, res) => {
  const userAbstracts = abstractsData.filter(abstract => abstract.userId === req.session.user.id);
  
  console.log('📊 Dashboard accessed by:', req.session.user.name, '| Abstracts:', userAbstracts.length);
  
  res.render('dashboard', { 
    user: req.session.user,
    abstractCount: userAbstracts.length,
    recentAbstracts: userAbstracts.slice(0, 5)
  });
});

app.get('/profile', isAuthenticated, (req, res) => {
  res.render('profile', { 
    user: req.session.user 
  });
});

// ABSTRACT CREATION ROUTE
app.get('/abstract/new', isAuthenticated, (req, res) => {
  res.render('daily-abstract', { 
    user: req.session.user,
    error: null
  });
});

app.post('/abstract/new', isAuthenticated, (req, res) => {
  try {
    const {
      date, day, semester, section, roomNo, totalStudents,
      period1, period2, period3, period4, period5, period6, period7,
      students1, students2, students3, students4, students5, students6, students7,
      deviation1, deviation2
    } = req.body;
    
    // Complete user details save karo
    const newAbstract = {
      id: 'abstract-' + Date.now(),
      userId: req.session.user.id,
      userName: req.session.user.name,
      userEmail: req.session.user.email,
      userFacultyId: req.session.user.facultyId,
      userDepartment: req.session.user.department,
      date: date,
      day: day,
      semester: semester,
      section: section,
      roomNo: roomNo,
      totalStudents: parseInt(totalStudents),
      schedule: [period1, period2, period3, period4, period5, period6, period7],
      studentCount: [
        parseInt(students1) || 0, 
        parseInt(students2) || 0, 
        parseInt(students3) || 0,
        parseInt(students4) || 0, 
        parseInt(students5) || 0, 
        parseInt(students6) || 0, 
        parseInt(students7) || 0
      ],
      deviations: [],
      createdAt: new Date(),
      status: 'submitted'
    };
    
    // Deviations add karo
    if (deviation1 && deviation1.trim() !== '') {
      newAbstract.deviations.push({ reason: deviation1 });
    }
    if (deviation2 && deviation2.trim() !== '') {
      newAbstract.deviations.push({ reason: deviation2 });
    }
    
    // GLOBAL ARRAY MEIN SAVE KARO
    abstractsData.unshift(newAbstract);
    
    console.log('✅ ABSTRACT SUCCESSFULLY CREATED:');
    console.log('   👨‍🏫 Faculty:', req.session.user.name);
    console.log('   📅 Date:', newAbstract.date);
    console.log('   🏫 Class:', newAbstract.semester, newAbstract.section);
    console.log('   📊 Total Abstracts in System:', abstractsData.length);
    
    res.redirect('/abstract/view');
    
  } catch (error) {
    console.error('❌ Error creating abstract:', error);
    res.render('daily-abstract', { 
      user: req.session.user,
      error: 'Error creating abstract. Please try again.'
    });
  }
});

app.get('/abstract/view', isAuthenticated, (req, res) => {
  let userAbstracts;
  
  if (req.session.user.role === 'admin') {
    // Admin ko sab abstracts dikhao
    userAbstracts = abstractsData;
    console.log('👑 Admin viewing ALL abstracts:', userAbstracts.length);
  } else {
    // Faculty ko sirf apne abstracts
    userAbstracts = abstractsData.filter(abstract => abstract.userId === req.session.user.id);
    console.log('👨‍🏫 Faculty viewing own abstracts:', userAbstracts.length);
  }
  
  res.render('view-abstracts', { 
    user: req.session.user,
    abstracts: userAbstracts,
    error: null
  });
});

app.get('/abstract/:id', isAuthenticated, (req, res) => {
  const abstractId = req.params.id;
  const abstract = abstractsData.find(abs => abs.id === abstractId);
  
  if (!abstract) {
    return res.render('error', { 
      error: 'Abstract not found',
      user: req.session.user
    });
  }
  
  // Admin ko sab abstracts dikhane do, faculty ko sirf apne
  if (abstract.userId !== req.session.user.id && req.session.user.role !== 'admin') {
    return res.render('error', {
      error: 'Access denied. You can only view your own abstracts.',
      user: req.session.user
    });
  }
  
  res.render('abstract-details', {
    user: req.session.user,
    abstract: abstract
  });
});

// ADMIN ROUTES
app.get('/admin', isAdmin, (req, res) => {
  const allAbstracts = abstractsData;
  const allUsers = usersData.filter(user => user.role === 'faculty');
  
  const stats = {
    totalAbstracts: allAbstracts.length,
    totalFaculty: allUsers.length,
    abstractsToday: allAbstracts.filter(abs => {
      const today = new Date().toDateString();
      return new Date(abs.date).toDateString() === today;
    }).length,
    recentAbstracts: allAbstracts.slice(0, 10)
  };
  
  console.log('👑 Admin dashboard - Abstracts:', stats.totalAbstracts, 'Faculty:', stats.totalFaculty);
  
  res.render('admin-dashboard', {
    user: req.session.user,
    stats: stats,
    recentAbstracts: stats.recentAbstracts
  });
});

app.get('/admin/abstracts', isAdmin, (req, res) => {
  const allAbstracts = abstractsData;
  
  console.log('👑 Admin viewing all abstracts:', allAbstracts.length);
  
  res.render('admin-abstracts', {
    user: req.session.user,
    abstracts: allAbstracts,
    error: null
  });
});

app.get('/admin/faculty', isAdmin, (req, res) => {
  const facultyUsers = usersData.filter(user => user.role === 'faculty');
  
  // Faculty members ke saath abstracts count bhi calculate karo
  const facultyWithAbstracts = facultyUsers.map(faculty => {
    const abstractsCount = abstractsData.filter(abs => abs.userId === faculty.id).length;
    return {
      ...faculty,
      abstractsCount: abstractsCount
    };
  });

  // Total abstracts calculate karo
  const totalAbstracts = facultyWithAbstracts.reduce((total, faculty) => total + faculty.abstractsCount, 0);
  
  console.log('👑 Admin viewing faculty members:', facultyWithAbstracts.length);
  
  res.render('admin-faculty', {
    user: req.session.user,
    faculty: facultyWithAbstracts,
    totalAbstracts: totalAbstracts,
    error: null
  });
});

app.get('/admin/faculty/:userId', isAdmin, (req, res) => {
  const userId = req.params.userId;
  const facultyAbstracts = abstractsData.filter(abs => abs.userId === userId);
  const facultyUser = usersData.find(user => user.id === userId);
  
  if (!facultyUser) {
    return res.render('error', {
      error: 'Faculty member not found',
      user: req.session.user
    });
  }
  
  console.log('👑 Admin viewing faculty abstracts:', facultyUser.name, '| Count:', facultyAbstracts.length);
  
  res.render('admin-faculty-abstracts', {
    user: req.session.user,
    faculty: facultyUser,
    abstracts: facultyAbstracts,
    error: null
  });
});

// 🔥 CHAT ROUTES - ADDED HERE
app.get('/chat', isAuthenticated, (req, res) => {
  res.render('chat', {
    user: req.session.user,
    messages: chatMessages.slice(-50), // Last 50 messages
    error: null
  });
});

// Get chat messages (API)
app.get('/api/chat/messages', isAuthenticated, (req, res) => {
  res.json({
    success: true,
    messages: chatMessages.slice(-50)
  });
});

// Send message (API)
app.post('/api/chat/send', isAuthenticated, (req, res) => {
  try {
    const { message } = req.body;
    
    if (!message || message.trim() === '') {
      return res.json({ success: false, error: 'Message cannot be empty' });
    }

    const newMessage = {
      id: 'msg-' + Date.now(),
      userId: req.session.user.id,
      userName: req.session.user.name,
      userRole: req.session.user.role,
      userFacultyId: req.session.user.facultyId,
      message: message.trim(),
      timestamp: new Date(),
      type: 'text'
    };

    chatMessages.push(newMessage);
    
    // Keep only last 100 messages to prevent memory issues
    if (chatMessages.length > 100) {
      chatMessages = chatMessages.slice(-100);
    }

    console.log('💬 New chat message:', newMessage.userName, '-', newMessage.message.substring(0, 50) + '...');
    
    res.json({ success: true, message: newMessage });
  } catch (error) {
    console.error('❌ Chat send error:', error);
    res.json({ success: false, error: 'Failed to send message' });
  }
});

// Clear chat (Admin only)
app.post('/api/chat/clear', isAdmin, (req, res) => {
  chatMessages = [];
  console.log('🗑️ Chat cleared by admin:', req.session.user.name);
  res.json({ success: true, message: 'Chat cleared successfully' });
});

// DEBUG ROUTES
app.get('/debug-data', (req, res) => {
  res.json({
    total_abstracts: abstractsData.length,
    abstracts: abstractsData,
    total_users: usersData.length,
    users: usersData,
    chat_messages: chatMessages.length,
    session_user: req.session.user
  });
});

// Reset data route (development ke liye)
app.get('/reset-data', (req, res) => {
  abstractsData = [];
  chatMessages = [];
  usersData = [
    {
      id: 'admin-001',
      name: 'Admin User',
      email: 'admin@college.com',
      facultyId: 'ADMIN001',
      password: 'admin123',
      role: 'admin',
      department: 'ADMINISTRATION',
      createdAt: new Date()
    }
  ];
  console.log('🔄 Data reset successfully');
  res.redirect('/');
});

app.get('/logout', (req, res) => {
  console.log('🚪 User logged out:', req.session.user?.name);
  req.session.destroy();
  res.redirect('/login');
});

// Error handler
app.use((err, req, res, next) => {
  console.error('❌ Error:', err);
  res.status(500).render('error', { 
    error: err.message || 'Something went wrong!',
    user: req.session.user 
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).render('404', { user: req.session.user });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`👑 Admin Login: admin@college.com / admin123`);
  console.log(`👨‍🏫 Faculty Login: Any email/password (auto-create)`);
  console.log(`💬 Chat System: http://localhost:${PORT}/chat`);
  console.log(`🐛 Debug Data: http://localhost:${PORT}/debug-data`);
  console.log(`🔄 Reset Data: http://localhost:${PORT}/reset-data`);
});