import React, { useState, useEffect } from 'react';
import './App.css';

const AVAILABLE_LABELS = [
  { id: 'l1', color: '#ff5630', text: 'Błąd' },
  { id: 'l2', color: '#ffab00', text: 'Pilne' },
  { id: 'l3', color: '#36b37e', text: 'Nowa funkcja' },
  { id: 'l4', color: '#0052cc', text: 'Design' }
];

// !!! TUTAJ WKLEJ LINK, KTÓRY SKOPIOWAŁEŚ Z GOOGLE APPS SCRIPT !!!
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbz30_8a8tpFoIag2kfWrYR61NLdjuy3UbVIE0fKQp_mOtIR4xnin4d469ZGUPQEJjVB/exec';

;

function App() {
  const [currentUserEmail, setCurrentUserEmail] = useState(null);
  const [loginInput, setLoginInput] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const [teams, setTeams] = useState([]);
  const [boards, setBoards] = useState([]);
  const [columns, setColumns] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [subtasks, setSubtasks] = useState([]);
  const [attachments, setAttachments] = useState([]);
  const [comments, setComments] = useState([]);
  
  const [activeBoardId, setActiveBoardId] = useState(null);

  const [addingTaskToColumn, setAddingTaskToColumn] = useState(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [selectedTask, setSelectedTask] = useState(null);
  const [isEditingDesc, setIsEditingDesc] = useState(false);
  const [tempDescription, setTempDescription] = useState('');
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [editingSubtaskId, setEditingSubtaskId] = useState(null);
  const [tempSubtaskDesc, setTempSubtaskDesc] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkName, setNewLinkName] = useState('');
  const [isAddingLink, setIsAddingLink] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [newCommentText, setNewCommentText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [tempAssignee, setTempAssignee] = useState('');
  const [tempDueDate, setTempDueDate] = useState('');

  const [customPrompt, setCustomPrompt] = useState({ isOpen: false, type: null, targetId: null, title: '', placeholder: '' });
  const [promptInputValue, setPromptInputValue] = useState('');
  const [deleteModal, setDeleteModal] = useState({ isOpen: false, type: null, id: null, title: '' });

  useEffect(() => {
    const savedEmail = localStorage.getItem('kanban_fake_email');
    if (savedEmail) {
      setCurrentUserEmail(savedEmail);
      setIsAdmin(ADMIN_EMAILS.includes(savedEmail));
    }
  }, []);

  useEffect(() => {
    if (currentUserEmail) {
      fetchData();
    }
  }, [currentUserEmail]);

  const callGoogleApi = async (action, payload = {}) => {
    try {
      const response = await fetch(SCRIPT_URL, {
        method: 'POST',
        body: JSON.stringify({ action, payload })
      });
      return await response.json();
    } catch (err) {
      console.error("API Error:", err);
      return { error: err.toString() };
    }
  };

  const fetchData = async () => {
    setIsLoading(true);
    const data = await callGoogleApi('get_all_data');
    if (data && !data.error) {
      if (data.teams) setTeams(data.teams);
      if (data.boards) {
        setBoards(data.boards);
        if (data.boards.length > 0 && !activeBoardId) setActiveBoardId(data.boards[0].id);
      }
      if (data.columns) setColumns(data.columns);
      if (data.subtasks) setSubtasks(data.subtasks);
      if (data.attachments) setAttachments(data.attachments);
      if (data.comments) setComments(data.comments);
      
      // USTAWIANIE UPRAWNIEŃ ADMINA NA BAZIE ARKUSZA GOOGLE
      if (data.admins) {
        const loggedInEmail = localStorage.getItem('kanban_fake_email');
        const hasAdminProps = data.admins.some(admin => admin.email && admin.email.toLowerCase() === loggedInEmail);
        setIsAdmin(hasAdminProps);
      }
      
      if (data.tasks) {
        const parsedTasks = data.tasks.map(t => {
          let labels = [];
          if (t.labels) {
            try { labels = JSON.parse(t.labels); } catch(e) { labels = []; }
          }
          return { ...t, labels };
        });
        setTasks(parsedTasks);
      }
    }
    setIsLoading(false);
  };

  const handleFakeLogin = (e) => {
    e.preventDefault();
    if (!loginInput.includes('@')) { alert('Podaj prawidłowy adres e-mail'); return; }
    localStorage.setItem('kanban_fake_email', loginInput.toLowerCase());
    setCurrentUserEmail(loginInput.toLowerCase());
    // Uprawnienia admina ustawią się same ułamek sekundy później, gdy funkcja fetchData pobierze listę z Arkusza
  };

  const handleLogout = () => {
    localStorage.removeItem('kanban_fake_email');
    setCurrentUserEmail(null);
    setIsAdmin(false);
    setBoards([]);
    setActiveBoardId(null);
  };

  const handleOpenPrompt = (type, targetId = null) => {
    let title = ''; let placeholder = '';
    if (type === 'team') { title = 'Nowy Zespół'; placeholder = 'Nazwa zespołu...'; }
    if (type === 'board') { title = 'Nowa Tablica'; placeholder = 'Nazwa tablicy...'; }
    if (type === 'column') { title = 'Nowa Kolumna'; placeholder = 'Nazwa kolumny...'; }
    setCustomPrompt({ isOpen: true, type, targetId, title, placeholder }); setPromptInputValue('');
  };

  const handleConfirmPrompt = async () => {
    if (promptInputValue.trim() === '') { setCustomPrompt({ ...customPrompt, isOpen: false }); return; }
    
    if (customPrompt.type === 'team') {
      const newTeam = { id: 't_' + Date.now(), name: promptInputValue };
      await callGoogleApi('upsert_item', { sheet: 'teams', data: newTeam });
      setTeams([...teams, newTeam]);
    } else if (customPrompt.type === 'board') {
      const newId = 'b_' + Date.now();
      const newBoard = { id: newId, team_id: customPrompt.targetId, name: promptInputValue };
      await callGoogleApi('upsert_item', { sheet: 'boards', data: newBoard });
      setBoards([...boards, newBoard]); setActiveBoardId(newId);
    } else if (customPrompt.type === 'column') {
      const newColumn = { id: 'c_' + Date.now(), board_id: activeBoardId, title: promptInputValue };
      await callGoogleApi('upsert_item', { sheet: 'columns', data: newColumn });
      setColumns([...columns, newColumn]);
    }
    setCustomPrompt({ isOpen: false, type: null, targetId: null, title: '', placeholder: '' }); setPromptInputValue('');
  };

  const handleSaveNewTask = async (columnId) => {
    if (newTaskTitle.trim() === '') { setAddingTaskToColumn(null); setNewTaskTitle(''); return; }
    const newTask = { 
      id: 'tsk_' + Date.now(), board_id: activeBoardId, column_id: columnId, 
      title: newTaskTitle, description: '', labels: [], author_email: currentUserEmail,
      assignee_email: '', due_date: ''
    };
    await callGoogleApi('upsert_item', { sheet: 'tasks', data: newTask });
    setTasks([...tasks, newTask]); setAddingTaskToColumn(null); setNewTaskTitle('');
  };

  const handleDragStart = (e, taskId) => { e.dataTransfer.setData('taskId', taskId); };
  const handleDragOver = (e) => e.preventDefault(); 
  const handleDrop = async (e, columnId) => {
    const droppedTaskId = e.dataTransfer.getData('taskId'); if (!droppedTaskId) return;
    const taskToUpdate = tasks.find(t => t.id.toString() === droppedTaskId);
    if (!taskToUpdate) return;
    const updated = { ...taskToUpdate, column_id: columnId };
    await callGoogleApi('upsert_item', { sheet: 'tasks', data: updated });
    setTasks(prevTasks => prevTasks.map(task => task.id.toString() === droppedTaskId ? updated : task));
    if (selectedTask && selectedTask.id.toString() === droppedTaskId) setSelectedTask(updated);
  };

  const handleStatusChange = async (newColumnId) => {
    const updated = { ...selectedTask, column_id: newColumnId };
    await callGoogleApi('upsert_item', { sheet: 'tasks', data: updated });
    setTasks(tasks.map(t => t.id === selectedTask.id ? updated : t)); setSelectedTask(updated);
  };

  const handleSaveDescription = async () => {
    const updated = { ...selectedTask, description: tempDescription };
    await callGoogleApi('upsert_item', { sheet: 'tasks', data: updated });
    setTasks(tasks.map(t => t.id === selectedTask.id ? updated : t)); setSelectedTask(updated); setIsEditingDesc(false);
  };

  const handleToggleLabel = async (labelId) => {
    const currentLabels = selectedTask.labels || [];
    const newLabels = currentLabels.includes(labelId) ? currentLabels.filter(id => id !== labelId) : [...currentLabels, labelId];
    const updated = { ...selectedTask, labels: newLabels };
    await callGoogleApi('upsert_item', { sheet: 'tasks', data: updated });
    setTasks(tasks.map(t => t.id === selectedTask.id ? updated : t)); setSelectedTask(updated);
  };

  const handleSaveAssignee = async () => {
    const updated = { ...selectedTask, assignee_email: tempAssignee };
    await callGoogleApi('upsert_item', { sheet: 'tasks', data: updated });
    setTasks(tasks.map(t => t.id === selectedTask.id ? updated : t)); setSelectedTask(updated);
  };

  const handleSaveDueDate = async () => {
    const updated = { ...selectedTask, due_date: tempDueDate };
    await callGoogleApi('upsert_item', { sheet: 'tasks', data: updated });
    setTasks(tasks.map(t => t.id === selectedTask.id ? updated : t)); setSelectedTask(updated);
  };

  const handleAddSubtask = async () => {
    if (newSubtaskTitle.trim() === '') return;
    const newSub = { id: 'sub_' + Date.now(), task_id: selectedTask.id, title: newSubtaskTitle, is_completed: false, description: '' };
    await callGoogleApi('upsert_item', { sheet: 'subtasks', data: newSub });
    setSubtasks([...subtasks, newSub]); setNewSubtaskTitle('');
  };
  const handleToggleSubtask = async (subtaskId) => {
    const targetSub = subtasks.find(s => s.id === subtaskId); if (!targetSub) return;
    const nextState = !targetSub.is_completed;
    const updated = { ...targetSub, is_completed: nextState };
    await callGoogleApi('upsert_item', { sheet: 'subtasks', data: updated });
    setSubtasks(subtasks.map(s => s.id === subtaskId ? updated : s));
  };
  const handleSaveSubtaskDesc = async (subtaskId) => {
    const targetSub = subtasks.find(s => s.id === subtaskId); if (!targetSub) return;
    const updated = { ...targetSub, description: tempSubtaskDesc };
    await callGoogleApi('upsert_item', { sheet: 'subtasks', data: updated });
    setSubtasks(subtasks.map(s => s.id === subtaskId ? updated : s)); setEditingSubtaskId(null);
  };
  const handleDeleteSubtask = async (subtaskId) => {
    await callGoogleApi('delete_item', { sheet: 'subtasks', id: subtaskId });
    setSubtasks(subtasks.filter(s => s.id !== subtaskId)); if (editingSubtaskId === subtaskId) setEditingSubtaskId(null);
  };

  const handleAddLink = async () => {
    if (newLinkUrl.trim() === '') return;
    const newAtt = { id: 'att_' + Date.now(), task_id: selectedTask.id, type: 'link', name: newLinkName || newLinkUrl, url: newLinkUrl };
    await callGoogleApi('upsert_item', { sheet: 'attachments', data: newAtt });
    setAttachments([newAtt, ...attachments]); setNewLinkUrl(''); setNewLinkName(''); setIsAddingLink(false);
  };

  // WGROWADZENIE DO DYSKU GOOGLE PRZEZ BASE64
  const handleFileUpload = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    setIsUploading(true);
    
    const reader = new FileReader();
    reader.onload = async () => {
      const base64String = reader.result.split(',')[1];
      const newAtt = await callGoogleApi('upload_file', {
        taskId: selectedTask.id,
        fileName: file.name,
        mimeType: file.type,
        base64: base64String
      });
      if (newAtt && !newAtt.error) {
        setAttachments([newAtt, ...attachments]);
      } else {
        alert('Błąd wgrywania pliku do Dysku Google.');
      }
      setIsUploading(false);
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteAttachment = async (attId) => {
    await callGoogleApi('delete_item', { sheet: 'attachments', id: attId });
    setAttachments(attachments.filter(a => a.id !== attId));
  };

  const handleAddComment = async () => {
    if (newCommentText.trim() === '') return;
    const newComm = { id: 'cmt_' + Date.now(), task_id: selectedTask.id, author_email: currentUserEmail, content: newCommentText, created_at: new Date().toISOString() };
    await callGoogleApi('upsert_item', { sheet: 'comments', data: newComm });
    setComments([newComm, ...comments]); setNewCommentText('');
  };
  const handleDeleteComment = async (commentId) => {
    await callGoogleApi('delete_item', { sheet: 'comments', id: commentId });
    setComments(comments.filter(c => c.id !== commentId));
  };

  const requestDelete = (type, id, title) => setDeleteModal({ isOpen: true, type, id, title });
  const executeDelete = async () => {
    let sheetName = '';
    if (deleteModal.type === 'task') { sheetName = 'tasks'; setTasks(tasks.filter(t => t.id !== deleteModal.id)); setSelectedTask(null); }
    else if (deleteModal.type === 'column') { sheetName = 'columns'; setColumns(columns.filter(c => c.id !== deleteModal.id)); }
    else if (deleteModal.type === 'board') { sheetName = 'boards'; setBoards(boards.filter(b => b.id !== deleteModal.id)); if (activeBoardId === deleteModal.id) setActiveBoardId(null); }
    else if (deleteModal.type === 'team') { sheetName = 'teams'; setTeams(teams.filter(t => t.id !== deleteModal.id)); }
    
    if (sheetName) {
      await callGoogleApi('delete_item', { sheet: sheetName, id: deleteModal.id });
    }
    setDeleteModal({ isOpen: false, type: null, id: null, title: '' });
  };

  const openModal = (task) => {
    setSelectedTask(task); setTempDescription(task.description || ''); setIsEditingDesc(false);
    setNewSubtaskTitle(''); setEditingSubtaskId(null); setIsAddingLink(false); setNewCommentText('');
    setTempAssignee(task.assignee_email || ''); setTempDueDate(task.due_date || '');
  };

  const activeBoardColumns = columns.filter(c => c.board_id === activeBoardId);
  const filteredTasks = tasks.filter(t => t.board_id === activeBoardId).filter(t => 
    t.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (t.description && t.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (t.assignee_email && t.assignee_email.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (t.author_email && t.author_email.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  if (!currentUserEmail) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: '#0079bf', fontFamily: 'sans-serif' }}>
        <div style={{ backgroundColor: 'white', padding: '40px', borderRadius: '8px', boxShadow: '0 4px 15px rgba(0,0,0,0.2)', width: '350px', textAlign: 'center' }}>
          <h1 style={{ color: '#172b4d', margin: '0 0 10px 0' }}>Kanban Pro 🚀</h1>
          <p style={{ color: '#5e6c84', marginBottom: '30px', fontSize: '14px', lineHeight: '1.5' }}>Podaj firmowy e-mail, aby wejść do tablicy Google Workspace.</p>
          <form onSubmit={handleFakeLogin} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            <input type="email" placeholder="Adres e-mail" value={loginInput} onChange={(e) => setLoginInput(e.target.value)} required style={{ padding: '12px', borderRadius: '4px', border: '2px solid #dfe1e6', outline: 'none', fontSize: '14px' }} />
            <button type="submit" style={{ padding: '12px', borderRadius: '4px', border: 'none', backgroundColor: '#0052cc', color: 'white', fontWeight: 'bold', cursor: 'pointer', fontSize: '14px' }}>Wejdź do systemu</button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', height: '100vh', fontFamily: 'sans-serif', color: '#172b4d', overflow: 'hidden' }}>
      {/* SIDEBAR */}
      <div style={{ width: '280px', backgroundColor: '#026aa7', color: 'white', display: 'flex', flexDirection: 'column', padding: '20px 0', overflowY: 'auto', flexShrink: 0 }}>
        <h2 style={{ padding: '0 20px', margin: '0 0 20px 0', fontSize: '20px' }}>Kanban Pro 🚀</h2>
        {isLoading && <p style={{ padding: '0 20px', color: '#8bbdd9', fontSize: '12px' }}>Ładowanie z Arkusza Google...</p>}
        {teams.map(team => (
          <div key={team.id} style={{ marginBottom: '25px' }}>
            <div style={{ padding: '5px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.1)' }}>
              <span style={{ fontWeight: 'bold', fontSize: '13px', textTransform: 'uppercase', color: '#8bbdd9' }}>{team.name}</span>
              {isAdmin && <button onClick={() => requestDelete('team', team.id, team.name)} style={{ background: 'transparent', border: 'none', color: '#ff9999', cursor: 'pointer', fontSize: '12px' }}>🗑</button>}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', marginTop: '5px' }}>
              {boards.filter(b => b.team_id === team.id).map(board => (
                <div key={board.id} style={{ display: 'flex', alignItems: 'center', backgroundColor: activeBoardId === board.id ? 'rgba(255,255,255,0.2)' : 'transparent' }}>
                  <button onClick={() => setActiveBoardId(board.id)} style={{ flexGrow: 1, padding: '8px 20px', textAlign: 'left', border: 'none', background: 'transparent', color: 'white', cursor: 'pointer' }}>📊 {board.name}</button>
                  {isAdmin && <button onClick={() => requestDelete('board', board.id, board.name)} style={{ background: 'transparent', border: 'none', color: '#ff9999', cursor: 'pointer', paddingRight: '20px', fontSize: '12px' }}>🗑</button>}
                </div>
              ))}
              {isAdmin && <button onClick={() => handleOpenPrompt('board', team.id)} style={{ padding: '8px 20px', textAlign: 'left', border: 'none', backgroundColor: 'transparent', color: '#8bbdd9', cursor: 'pointer', fontSize: '13px' }}>+ Utwórz tablicę</button>}
            </div>
          </div>
        ))}
        {isAdmin && (
          <div style={{ padding: '0 20px', marginTop: '10px' }}>
            <button onClick={() => handleOpenPrompt('team')} style={{ width: '100%', padding: '10px', backgroundColor: 'rgba(255,255,255,0.1)', color: 'white', border: '1px solid rgba(255,255,255,0.3)', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>+ Nowy Zespół</button>
          </div>
        )}
        <div style={{ padding: '20px', marginTop: 'auto', backgroundColor: 'rgba(0,0,0,0.2)', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
          {isAdmin && <span style={{ display: 'inline-block', backgroundColor: '#ffab00', color: '#172b4d', padding: '2px 6px', borderRadius: '3px', fontSize: '10px', fontWeight: 'bold', marginBottom: '8px' }}>ADMINISTRATOR</span>}
          <p style={{ margin: '0 0 10px 0', fontSize: '12px', color: '#8bbdd9' }}>Zalogowano jako:</p>
          <p style={{ margin: '0 0 15px 0', fontSize: '14px', fontWeight: 'bold', wordBreak: 'break-all' }}>{currentUserEmail}</p>
          <button onClick={handleLogout} style={{ width: '100%', padding: '8px', backgroundColor: 'transparent', border: '1px solid rgba(255,255,255,0.3)', color: 'white', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}>Zmień użytkownika</button>
        </div>
      </div>

      {/* GŁÓWNY OBSZAR */}
      <div style={{ flex: 1, backgroundColor: '#0079bf', display: 'flex', flexDirection: 'column', overflowX: 'auto' }}>
        {activeBoardId ? (
          <>
            <div style={{ padding: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ color: 'white', margin: 0 }}>{boards.find(b => b.id === activeBoardId)?.name}</h2>
              <input type="text" placeholder="🔍 Szukaj zadań..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} style={{ padding: '10px 15px', borderRadius: '20px', border: 'none', width: '300px', outline: 'none', boxShadow: '0 2px 5px rgba(0,0,0,0.1)' }} />
            </div>
            <div style={{ display: 'flex', gap: '20px', padding: '0 20px 20px 20px', alignItems: 'flex-start', flexGrow: 1 }}>
              {activeBoardColumns.map(column => (
                <div key={column.id} onDragOver={handleDragOver} onDrop={(e) => handleDrop(e, column.id)} style={{ backgroundColor: '#ebecf0', borderRadius: '8px', width: '280px', padding: '10px', boxShadow: '0 1px 3px rgba(0,0,0,0.2)', flexShrink: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                    <h3 style={{ margin: 0, fontSize: '16px' }}>{column.title}</h3>
                    {isAdmin && <button onClick={() => requestDelete('column', column.id, column.title)} style={{ background: 'transparent', border: 'none', color: '#5e6c84', cursor: 'pointer' }}>✖</button>}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minHeight: '20px' }}>
                    {filteredTasks.filter(task => task.column_id === column.id).map(task => {
                      const taskSubs = subtasks.filter(s => s.task_id === task.id);
                      const taskAtts = attachments.filter(a => a.task_id === task.id);
                      const taskComms = comments.filter(c => c.task_id === task.id);
                      const isOverdue = task.due_date && new Date(task.due_date) < new Date(new Date().setHours(0,0,0,0));
                      return (
                        <div key={task.id} draggable onDragStart={(e) => handleDragStart(e, task.id)} onClick={() => openModal(task)} style={{ backgroundColor: 'white', padding: '10px', borderRadius: '3px', boxShadow: '0 1px 2px rgba(9,30,66,0.25)', cursor: 'grab', fontSize: '14px' }}>
                          {task.labels && task.labels.length > 0 && (
                            <div style={{ display: 'flex', gap: '4px', marginBottom: '8px', flexWrap: 'wrap' }}>
                              {task.labels.map(lId => { const l = AVAILABLE_LABELS.find(lbl => lbl.id === lId); return l ? <div key={lId} style={{ backgroundColor: l.color, height: '8px', width: '40px', borderRadius: '4px' }} /> : null; })}
                            </div>
                          )}
                          <div style={{ fontWeight: 'bold' }}>{task.title}</div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px' }}>
                            {task.assignee_email ? <div style={{ fontSize: '11px', color: '#0052cc', fontWeight: 'bold' }}>👤 {task.assignee_email.split('@')[0]}</div> : <div style={{ fontSize: '11px', color: '#8bbdd9' }}>Utw: {task.author_email.split('@')[0]}</div>}
                          </div>
                          {task.due_date && <div style={{ fontSize: '11px', color: isOverdue ? '#bf2600' : '#5e6c84', marginTop: '4px', fontWeight: 'bold' }}>📅 {new Date(task.due_date).toLocaleDateString('pl-PL')}</div>}
                          {(taskSubs.length > 0 || taskAtts.length > 0 || taskComms.length > 0) && (
                            <div style={{ marginTop: '8px', fontSize: '12px', color: '#5e6c84', display: 'flex', gap: '10px' }}>
                              {taskSubs.length > 0 && <span style={{ color: taskSubs.filter(s => s.is_completed).length === taskSubs.length ? '#36b37e' : '#5e6c84'}}>☑ {taskSubs.filter(s => s.is_completed).length}/{taskSubs.length}</span>}
                              {taskAtts.length > 0 && <span>📎 {taskAtts.length}</span>}
                              {taskComms.length > 0 && <span>💬 {taskComms.length}</span>}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {addingTaskToColumn === column.id ? (
                    <div style={{ marginTop: '10px' }}>
                      <textarea autoFocus value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} placeholder="Tytuł..." style={{ width: '100%', padding: '8px', borderRadius: '3px', border: 'none', resize: 'none', boxSizing: 'border-box', marginBottom: '8px' }} />
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button onClick={() => handleSaveNewTask(column.id)} style={{ backgroundColor: '#0079bf', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}>Dodaj</button>
                        <button onClick={() => setAddingTaskToColumn(null)} style={{ backgroundColor: 'transparent', color: '#5e6c84', border: 'none', cursor: 'pointer' }}>Anuluj</button>
                      </div>
                    </div>
                  ) : (
                    <button onClick={() => setAddingTaskToColumn(column.id)} style={{ marginTop: '10px', width: '100%', padding: '8px', border: 'none', backgroundColor: 'transparent', color: '#5e6c84', cursor: 'pointer', textAlign: 'left', fontWeight: 'bold' }}>+ Dodaj zadanie</button>
                  )}
                </div>
              ))}
              {isAdmin && (
                <div style={{ width: '280px', flexShrink: 0 }}>
                  <button onClick={() => handleOpenPrompt('column')} style={{ width: '100%', padding: '12px', backgroundColor: 'rgba(255,255,255,0.2)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', textAlign: 'left' }}>+ Dodaj kolumnę</button>
                </div>
              )}
            </div>
          </>
        ) : ( <div style={{ display: 'flex', height: '100%', justifyContent: 'center', alignItems: 'center', color: 'white', fontSize: '20px' }}>Wybierz tablicę z menu.</div> )}
      </div>

      {/* OKNO SZCZEGÓŁÓW ZADANIA */}
      {selectedTask && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: '#f4f5f7', width: '750px', maxWidth: '90%', maxHeight: '90vh', borderRadius: '8px', padding: '25px', overflowY: 'auto', position: 'relative' }}>
            <button onClick={() => setSelectedTask(null)} style={{ position: 'absolute', top: '15px', right: '15px', background: 'transparent', border: 'none', fontSize: '18px', cursor: 'pointer', color: '#42526e' }}>✖</button>
            <h2 style={{ marginTop: 0, marginBottom: '5px', color: '#172b4d' }}>{selectedTask.title}</h2>
            <p style={{ margin: '0 0 20px 0', fontSize: '12px', color: '#5e6c84' }}>Zgłoszone przez: {selectedTask.author_email}</p>
            
            <div style={{ display: 'flex', gap: '30px', flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 450px' }}>
                {/* ETYKIETY */}
                <div style={{ marginBottom: '25px' }}>
                  <h4 style={{ color: '#5e6c84', margin: '0 0 8px 0', fontSize: '12px', textTransform: 'uppercase' }}>Etykiety</h4>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    {AVAILABLE_LABELS.map(label => {
                      const isActive = selectedTask.labels && selectedTask.labels.includes(label.id);
                      return ( <button key={label.id} onClick={() => handleToggleLabel(label.id)} style={{ backgroundColor: isActive ? label.color : '#ebecf0', color: isActive ? 'white' : '#172b4d', border: 'none', padding: '4px 10px', borderRadius: '3px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}>{label.text}</button> );
                    })}
                  </div>
                </div>

                {/* OPIS */}
                <div style={{ marginBottom: '25px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <h4 style={{ color: '#5e6c84', margin: 0 }}>Opis zadania</h4>
                    {!isEditingDesc && <button onClick={() => setIsEditingDesc(true)} style={{ background: '#ebecf0', border: 'none', padding: '6px 12px', borderRadius: '3px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}>Edytuj</button>}
                  </div>
                  {isEditingDesc ? (
                    <div>
                      <textarea autoFocus value={tempDescription} onChange={(e) => setTempDescription(e.target.value)} style={{ width: '100%', minHeight: '100px', padding: '10px', borderRadius: '3px', boxSizing: 'border-box', marginBottom: '8px', border: '2px solid #0052cc', outline: 'none' }} />
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button onClick={handleSaveDescription} style={{ backgroundColor: '#0052cc', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}>Zapisz</button>
                        <button onClick={() => setIsEditingDesc(false)} style={{ backgroundColor: 'transparent', border: 'none', padding: '6px 12px', cursor: 'pointer', color: '#5e6c84' }}>Anuluj</button>
                      </div>
                    </div>
                  ) : (
                    <div onClick={() => setIsEditingDesc(true)} style={{ backgroundColor: 'white', padding: '15px', borderRadius: '3px', minHeight: '60px', cursor: 'pointer', boxShadow: '0 1px 2px rgba(9,30,66,0.25)' }}>
                      {selectedTask.description ? selectedTask.description : <span style={{color: '#97a0af', fontStyle: 'italic'}}>Brak opisu. Kliknij, aby dodać.</span>}
                    </div>
                  )}
                </div>

                {/* ZAŁĄCZNIKI NA DYSKU GOOGLE */}
                <div style={{ marginBottom: '25px' }}>
                  <h4 style={{ color: '#5e6c84', marginBottom: '12px' }}>Załączniki (Dysk Google)</h4>
                  {attachments.filter(a => a.task_id === selectedTask.id).length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '15px' }}>
                      {attachments.filter(a => a.task_id === selectedTask.id).map(att => (
                        <div key={att.id} style={{ display: 'flex', alignItems: 'center', backgroundColor: 'white', padding: '10px', borderRadius: '3px', boxShadow: '0 1px 2px rgba(9,30,66,0.1)' }}>
                          <span style={{ fontSize: '18px', marginRight: '10px' }}>{att.type === 'link' ? '🔗' : '📄'}</span>
                          <div style={{ flexGrow: 1 }}><a href={att.url} target="_blank" rel="noopener noreferrer" style={{ color: '#0052cc', textDecoration: 'none', fontWeight: 'bold' }}>{att.name}</a></div>
                          <button onClick={() => handleDeleteAttachment(att.id)} style={{ background: 'transparent', border: 'none', color: '#bf2600', cursor: 'pointer', fontSize: '14px' }}>🗑</button>
                        </div>
                      ))}
                    </div>
                  )}
                  {!isAddingLink ? (
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                      <label style={{ backgroundColor: '#ebecf0', color: '#172b4d', border: 'none', padding: '8px 16px', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}>
                        {isUploading ? 'Wgrywanie na Dysk Google...' : '📁 + Dodaj plik'}
                        <input type="file" style={{ display: 'none' }} onChange={handleFileUpload} disabled={isUploading} />
                      </label>
                      <button onClick={() => setIsAddingLink(true)} style={{ backgroundColor: '#ebecf0', color: '#172b4d', border: 'none', padding: '8px 16px', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}>+ Dodaj Link</button>
                    </div>
                  ) : (
                    <div style={{ backgroundColor: 'white', padding: '15px', borderRadius: '3px', boxShadow: '0 1px 2px rgba(9,30,66,0.25)' }}>
                      <input type="text" placeholder="Wklej link (https://...)" value={newLinkUrl} onChange={(e) => setNewLinkUrl(e.target.value)} style={{ width: '100%', padding: '8px', marginBottom: '10px', boxSizing: 'border-box', border: '2px solid #dfe1e6', borderRadius: '3px', outline: 'none' }} />
                      <input type="text" placeholder="Nazwa linku (opcjonalnie)" value={newLinkName} onChange={(e) => setNewLinkName(e.target.value)} style={{ width: '100%', padding: '8px', marginBottom: '10px', boxSizing: 'border-box', border: '2px solid #dfe1e6', borderRadius: '3px', outline: 'none' }} />
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button onClick={handleAddLink} style={{ backgroundColor: '#0052cc', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}>Zapisz</button>
                        <button onClick={() => setIsAddingLink(false)} style={{ backgroundColor: 'transparent', border: 'none', cursor: 'pointer', color: '#5e6c84' }}>Anuluj</button>
                      </div>
                    </div>
                  )}
                </div>

                {/* PODZADANIA */}
                <div style={{ marginBottom: '25px' }}>
                  <h4 style={{ color: '#5e6c84', marginBottom: '12px' }}>Podzadania</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '15px' }}>
                    {subtasks.filter(s => s.task_id === selectedTask.id).map(sub => (
                      <div key={sub.id} style={{ backgroundColor: 'white', padding: '10px', borderRadius: '3px', boxShadow: '0 1px 2px rgba(9,30,66,0.1)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <input type="checkbox" checked={sub.is_completed} onChange={() => handleToggleSubtask(sub.id)} style={{ cursor: 'pointer' }} />
                          <span style={{ textDecoration: sub.is_completed ? 'line-through' : 'none', color: sub.is_completed ? '#97a0af' : '#172b4d', flexGrow: 1, fontWeight: 'bold' }}>{sub.title}</span>
                          <button onClick={() => { setEditingSubtaskId(sub.id); setTempSubtaskDesc(sub.description || ''); }} style={{ background: 'transparent', border: 'none', color: '#5e6c84', cursor: 'pointer', fontSize: '12px', textDecoration: 'underline' }}>Opis</button>
                          <button onClick={() => handleDeleteSubtask(sub.id)} style={{ background: 'transparent', border: 'none', color: '#bf2600', cursor: 'pointer', fontSize: '14px' }}>🗑</button>
                        </div>
                        {editingSubtaskId === sub.id ? (
                          <div style={{ marginTop: '10px', marginLeft: '24px' }}>
                            <textarea autoFocus value={tempSubtaskDesc} onChange={(e) => setTempSubtaskDesc(e.target.value)} style={{ width: '100%', minHeight: '50px', padding: '8px', boxSizing: 'border-box', marginBottom: '8px', border: '2px solid #0052cc', outline: 'none' }} />
                            <div style={{ display: 'flex', gap: '8px' }}>
                              <button onClick={() => handleSaveSubtaskDesc(sub.id)} style={{ backgroundColor: '#0052cc', color: 'white', border: 'none', padding: '4px 8px', borderRadius: '3px', cursor: 'pointer' }}>Zapisz</button>
                              <button onClick={() => setEditingSubtaskId(null)} style={{ backgroundColor: 'transparent', border: 'none', cursor: 'pointer', color: '#5e6c84' }}>Anuluj</button>
                            </div>
                          </div>
                        ) : ( sub.description && <div style={{ marginTop: '5px', marginLeft: '26px', fontSize: '12px', color: '#5e6c84', whiteSpace: 'pre-wrap' }}>{sub.description}</div> )}
                      </div>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input type="text" value={newSubtaskTitle} onChange={(e) => setNewSubtaskTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleAddSubtask()} placeholder="Dodaj podzadanie..." style={{ flexGrow: 1, padding: '8px 12px', borderRadius: '3px', border: 'none', boxShadow: '0 1px 2px rgba(9,30,66,0.25)', outline: 'none' }} />
                    <button onClick={handleAddSubtask} style={{ backgroundColor: '#ebecf0', color: '#172b4d', border: 'none', padding: '8px 16px', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}>Dodaj</button>
                  </div>
                </div>

                {/* KOMENTARZE */}
                <div>
                  <h4 style={{ color: '#5e6c84', marginBottom: '12px' }}>Komentarze</h4>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', marginBottom: '15px' }}>
                    <textarea value={newCommentText} onChange={(e) => setNewCommentText(e.target.value)} placeholder="Napisz komentarz..." style={{ flexGrow: 1, padding: '8px 12px', borderRadius: '3px', border: '1px solid #dfe1e6', resize: 'vertical', minHeight: '40px', fontFamily: 'inherit', outline: 'none' }} />
                    <button onClick={handleAddComment} style={{ backgroundColor: '#0052cc', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold', whiteSpace: 'nowrap' }}>Wyślij</button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {comments.filter(c => c.task_id === selectedTask.id).map(comment => (
                      <div key={comment.id} style={{ backgroundColor: 'white', padding: '12px', borderRadius: '3px', boxShadow: '0 1px 2px rgba(9,30,66,0.1)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', alignItems: 'center' }}>
                          <span style={{ fontWeight: 'bold', fontSize: '12px', color: '#172b4d' }}>{comment.author_email.split('@')[0]}</span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <span style={{ fontSize: '10px', color: '#8bbdd9' }}>{new Date(comment.created_at).toLocaleString('pl-PL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
                            {comment.author_email === currentUserEmail && <button onClick={() => handleDeleteComment(comment.id)} style={{ background: 'transparent', border: 'none', color: '#bf2600', cursor: 'pointer', fontSize: '12px', padding: 0 }}>🗑</button>}
                          </div>
                        </div>
                        <div style={{ fontSize: '13px', color: '#172b4d', whiteSpace: 'pre-wrap', lineHeight: '1.4' }}>{comment.content}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* ACTION PANEL */}
              <div style={{ flex: '0 0 160px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
                <div>
                  <h4 style={{ color: '#5e6c84', margin: '0 0 6px 0', fontSize: '12px', textTransform: 'uppercase' }}>Status</h4>
                  <select value={selectedTask.column_id} onChange={(e) => handleStatusChange(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '3px', border: '1px solid #ccd0d5', backgroundColor: 'white', color: '#172b4d', fontWeight: 'bold', cursor: 'pointer', outline: 'none' }}>
                    {activeBoardColumns.map(col => <option key={col.id} value={col.id}>{col.title}</option>)}
                  </select>
                </div>
                <div>
                  <h4 style={{ color: '#5e6c84', margin: '0 0 6px 0', fontSize: '12px', textTransform: 'uppercase' }}>Przypisz do (E-mail)</h4>
                  <input type="email" placeholder="pracownik@firma.com" value={tempAssignee} onChange={(e) => setTempAssignee(e.target.value)} onBlur={handleSaveAssignee} style={{ width: '100%', padding: '8px', borderRadius: '3px', border: '1px solid #ccd0d5', boxSizing: 'border-box', outline: 'none', fontSize: '12px' }} />
                </div>
                <div>
                  <h4 style={{ color: '#5e6c84', margin: '0 0 6px 0', fontSize: '12px', textTransform: 'uppercase' }}>Termin</h4>
                  <input type="date" value={tempDueDate} onChange={(e) => setTempDueDate(e.target.value)} onBlur={handleSaveDueDate} style={{ width: '100%', padding: '8px', borderRadius: '3px', border: '1px solid #ccd0d5', boxSizing: 'border-box', outline: 'none', fontSize: '12px', fontFamily: 'inherit' }} />
                </div>
                <div>
                  <h4 style={{ color: '#5e6c84', margin: '0 0 6px 0', fontSize: '12px', textTransform: 'uppercase' }}>Akcje</h4>
                  <button onClick={() => requestDelete('task', selectedTask.id, selectedTask.title)} style={{ width: '100%', backgroundColor: '#ffebe6', color: '#bf2600', border: 'none', padding: '8px 12px', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold', textAlign: 'left' }}>🗑 Usuń zadanie</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL USUWANIA */}
      {deleteModal.isOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1200 }}>
          <div style={{ backgroundColor: 'white', width: '400px', maxWidth: '90%', borderRadius: '8px', padding: '25px', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}>
            <h3 style={{ marginTop: 0, color: '#172b4d' }}>Potwierdź usunięcie</h3>
            <p style={{ color: '#5e6c84', marginBottom: '25px', lineHeight: '1.5' }}>Czy na pewno chcesz usunąć: <strong>{deleteModal.title}</strong>?</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button onClick={() => setDeleteModal({ isOpen: false, type: null, id: null, title: '' })} style={{ padding: '8px 16px', borderRadius: '3px', border: 'none', backgroundColor: 'transparent', color: '#5e6c84', cursor: 'pointer', fontWeight: 'bold' }}>Anuluj</button>
              <button onClick={executeDelete} style={{ padding: '8px 16px', borderRadius: '3px', border: 'none', backgroundColor: '#e34935', color: 'white', cursor: 'pointer', fontWeight: 'bold' }}>Usuń trwale</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TWORZENIA */}
      {customPrompt.isOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1100 }}>
          <div style={{ backgroundColor: 'white', width: '400px', maxWidth: '90%', borderRadius: '8px', padding: '25px', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}>
            <h3 style={{ marginTop: 0, color: '#172b4d', marginBottom: '15px' }}>{customPrompt.title}</h3>
            <input autoFocus type="text" value={promptInputValue} onChange={(e) => setPromptInputValue(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleConfirmPrompt()} placeholder={customPrompt.placeholder} style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '2px solid #dfe1e6', outline: 'none', fontSize: '14px', boxSizing: 'border-box', marginBottom: '20px' }} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button onClick={() => setCustomPrompt({ ...customPrompt, isOpen: false })} style={{ padding: '8px 16px', borderRadius: '3px', border: 'none', backgroundColor: 'transparent', color: '#5e6c84', cursor: 'pointer', fontWeight: 'bold' }}>Anuluj</button>
              <button onClick={handleConfirmPrompt} style={{ padding: '8px 16px', borderRadius: '3px', border: 'none', backgroundColor: '#0052cc', color: 'white', cursor: 'pointer', fontWeight: 'bold' }}>Utwórz</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;