const express = require('express');
const router  = express.Router();

const { authenticate, requireRole } = require('../middleware/auth');
const { videoUpload, pdfUpload, handleUploadError } = require('../middleware/upload');

const auth    = require('../controllers/authController');
const users   = require('../controllers/userController');
const subject = require('../controllers/subjectController');
const quiz    = require('../controllers/quizController');
const msg     = require('../controllers/messageController');
const lora    = require('../controllers/loraController');
const badge   = require('../controllers/badgeController');

router.post('/auth/signup',  auth.signup);
router.post('/auth/login',   auth.login);
router.post('/auth/refresh', auth.refresh);
router.post('/auth/logout',  auth.logout);
router.get( '/auth/me',      authenticate, auth.me);

router.patch('/users/profile',        authenticate, requireRole('student'), users.updateProfile);
router.get(  '/users/leaderboard',    authenticate, users.leaderboard);
router.get(  '/users/students',       authenticate, requireRole('teacher','principal'), users.listStudents);
router.get(  '/users/teachers',       authenticate, requireRole('principal'), users.listTeachers);
router.post( '/users/teachers',       authenticate, requireRole('principal'), users.createTeacher);
router.delete('/users/teachers/:id',  authenticate, requireRole('principal'), users.deleteTeacher);

router.get( '/subjects',     authenticate, subject.getAllSubjects);
router.get( '/subjects/:id', authenticate, subject.getSubject);
router.post('/subjects',     authenticate, requireRole('teacher','principal'), subject.createSubject);

router.post('/subjects/:subjectId/chapters', authenticate, requireRole('teacher','principal'), subject.createChapter);

router.post('/chapters/:chapterId/levels', authenticate, requireRole('teacher','principal'), subject.createLevel);
router.post('/levels/:levelId/video',
  authenticate, requireRole('teacher','principal'),
  videoUpload.single('video'), handleUploadError, subject.uploadVideo);
router.post('/levels/:levelId/pdf',
  authenticate, requireRole('teacher','principal'),
  pdfUpload.single('pdf'), handleUploadError, subject.uploadPdf);
router.patch('/levels/:levelId/urls', authenticate, requireRole('teacher','principal'), subject.setLevelUrls);

router.post('/levels/:levelId/complete', authenticate, requireRole('student'), subject.completeLevel);
router.get( '/progress', authenticate, requireRole('student'), subject.getProgress);

router.get(   '/quizzes',              authenticate, quiz.listQuizzes);
router.get(   '/quizzes/:id',          authenticate, quiz.getQuiz);
router.post(  '/quizzes',              authenticate, requireRole('teacher','principal'), quiz.createQuiz);
router.delete('/quizzes/:id',          authenticate, requireRole('teacher','principal'), quiz.deleteQuiz);
router.post(  '/quizzes/:id/attempt',  authenticate, requireRole('student'), quiz.attemptQuiz);
router.get(   '/quizzes/:id/attempts', authenticate, requireRole('teacher','principal'), quiz.getAttempts);

router.get( '/messages/teachers',      authenticate, msg.listTeachersForChat);
router.get( '/messages/conversations', authenticate, msg.getConversations);
router.get( '/messages/:userId',       authenticate, msg.getThread);
router.post('/messages/:userId',       authenticate, msg.sendMessage);

router.get( '/lora/queue',        authenticate, requireRole('teacher','principal'), lora.getQueue);
router.get( '/lora/status',       authenticate, requireRole('teacher','principal'), lora.syncStatus);
router.post('/lora/sync',         lora.loraSync);
router.post('/lora/mark-synced',  authenticate, requireRole('teacher','principal'), lora.markSynced);

router.get( '/badges',              authenticate, requireRole('student'), badge.getMyBadges);
router.get( '/badges/:studentId',   authenticate, requireRole('teacher','principal'), badge.getStudentBadges);
router.post('/badges/check',        authenticate, requireRole('student'), badge.checkAndAwardBadges);

router.get( '/ai/analysis', authenticate, requireRole('student'), badge.getAIAnalysis);

router.post('/parents/register',       badge.registerParent);
router.post('/parents/login',          badge.parentLogin);
router.get( '/parents/student-report', badge.getStudentReport);
router.post('/parents/send-sms',       badge.sendSMSAlert);

router.get('/health', (req, res) => res.json({ status: 'ok', version: 'v2', timestamp: new Date() }));

module.exports = router;
