import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, Clock3, GraduationCap, PauseCircle, PlayCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useDemoData } from '../../app/providers/DemoDataProvider';
import { formatDate } from '../system-admin/systemAdminUtils';
export default function StudentTrainingPage() {
    const { user } = useAuth();
    const { data } = useDemoData();
    if (!user)
        return null;
    const enrollments = data.enrollments.filter((item) => item.studentUserId === user.id).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    const completed = enrollments.filter((item) => item.status === 'completed').length;
    const current = enrollments.filter((item) => item.status !== 'completed').length;
    return <>
    <div className="page-heading"><div><div className="eyebrow">STUDENT PORTAL</div><h1>My training</h1><p>Review your programs, dates, and center-confirmed completion status.</p></div></div>
    <div className="user-stat-row student-training-stats"><div className="user-stat"><span className="user-stat-icon user-stat-tone-0"><BookOpen size={16}/></span><span><small>Program enrollments</small><strong>{enrollments.length}</strong></span></div><div className="user-stat"><span className="user-stat-icon user-stat-tone-1"><PlayCircle size={16}/></span><span><small>Current training</small><strong>{current}</strong></span></div><div className="user-stat"><span className="user-stat-icon user-stat-tone-3"><CheckCircle2 size={16}/></span><span><small>Completed</small><strong>{completed}</strong></span></div><div className="user-stat"><span className="user-stat-icon user-stat-tone-2"><GraduationCap size={16}/></span><span><small>Certificates</small><strong>{data.certificates.filter((item) => item.studentUserId === user.id && item.status === 'issued').length}</strong></span></div></div>
    {enrollments.length ? <div className="student-enrollment-cards">{enrollments.map((enrollment) => <EnrollmentCard key={enrollment.id} enrollment={enrollment}/>)}</div> : <section className="surface-card student-empty-panel"><span><BookOpen size={22}/></span><h2>No training enrollments yet</h2><p>Your training program will appear here after the center admin registers your enrollment.</p><Link to="/student/profile" className="text-link">Review your profile <ArrowRight size={14}/></Link></section>}
    <div className="student-completion-note"><GraduationCap size={15}/><span>Training completion is confirmed by your center admin after reviewing the requirements. Reaching an expected end date does not automatically mark a program complete.</span></div>
  </>;
}
function EnrollmentCard({ enrollment }) {
    const { data } = useDemoData();
    const program = data.programs.find((item) => item.id === enrollment.programId);
    const isComplete = enrollment.status === 'completed';
    const statusIcon = isComplete ? CheckCircle2 : enrollment.status === 'paused' ? PauseCircle : enrollment.status === 'enrolled' ? Clock3 : PlayCircle;
    const StatusIcon = statusIcon;
    const elapsed = Date.now() - new Date(enrollment.startedAt).getTime();
    const plannedDuration = Math.max(1, new Date(enrollment.expectedCompletionAt).getTime() - new Date(enrollment.startedAt).getTime());
    const timelineProgress = isComplete ? 100 : Math.min(92, Math.max(enrollment.status === 'enrolled' ? 5 : 10, Math.round(elapsed / plannedDuration * 100)));
    return <article className="surface-card student-enrollment-card"><div className="student-enrollment-card-top"><span className="student-enrollment-program-icon"><BookOpen size={18}/></span><span className={`status-badge ${isComplete ? 'status-active' : enrollment.status === 'paused' ? 'status-inactive' : 'status-progress'}`}><i /> {enrollment.status.replace('_', ' ')}</span></div><h2>{program?.name ?? 'Training program'}</h2><p>{program?.description ?? 'Program details are not available.'}</p><div className="student-enrollment-stats"><span><Clock3 size={13}/><strong>{program?.durationMonths ?? '—'} months</strong><small>Program duration</small></span><span><CalendarDays size={13}/><strong>{formatDate(enrollment.startedAt)}</strong><small>Training started</small></span><span><CalendarDays size={13}/><strong>{formatDate(enrollment.expectedCompletionAt)}</strong><small>Expected completion</small></span></div><div className="student-timeline-progress"><div><span>Training timeline</span><small>{isComplete ? 'Admin confirmed' : 'Date-based estimate only'}</small></div><div className="timeline-track"><i style={{ width: `${timelineProgress}%` }}/></div><div className="training-timeline"><span className="timeline-point done"><i /> Enrolled <small>{formatDate(enrollment.startedAt)}</small></span><span className={`timeline-point ${enrollment.status === 'in_progress' || isComplete ? 'done' : ''}`}><i /> In training</span><span className={`timeline-point ${isComplete ? 'done' : ''}`}><i /> Complete{isComplete && enrollment.completedAt && <small>{formatDate(enrollment.completedAt)}</small>}</span></div></div><div className="student-enrollment-card-foot"><span><StatusIcon size={14}/> {isComplete ? `Completion confirmed ${enrollment.completedAt ? formatDate(enrollment.completedAt) : ''}` : 'Completion requires center review'}</span>{isComplete && <Link to="/student/certificates">Certificate status <ArrowRight size={13}/></Link>}</div></article>;
}
