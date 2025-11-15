    (function(){
      // ------------------ Utils ------------------
      const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,8);
      const qs = sel => document.querySelector(sel);
      const qsa = sel => Array.from(document.querySelectorAll(sel));
      const storeKey = 'kanban_premium_v1';

      // ------------------ State ------------------
      let tasks = JSON.parse(localStorage.getItem(storeKey) || '[]');

      // ------------------ Elements ------------------
      const todoList = qs('#todo-list');
      const progressList = qs('#progress-list');
      const reviewList = qs('#review-list');
      const doneList = qs('#done-list');
      const counts = {
        todo: qs('#count-todo'),
        progress: qs('#count-progress'),
        review: qs('#count-review'),
        done: qs('#count-done')
      };

      const btnNew = qs('#btn-new');
      const addTodo = qs('#add-todo');
      const addProgress = qs('#add-progress');
      const addReview = qs('#add-review');
      const addDone = qs('#add-done');
      const btnClear = qs('#btn-clear');
      const btnExport = qs('#btn-export');

      const taskModalEl = qs('#taskModal');
      const taskModal = new bootstrap.Modal(taskModalEl);
      const detailModal = new bootstrap.Modal(qs('#detailModal'));
      const form = qs('#taskForm');

      // Confirmation modals
      const deleteConfirmModal = new bootstrap.Modal(qs('#deleteConfirmModal'));
      const clearConfirmModal = new bootstrap.Modal(qs('#clearConfirmModal'));
      const exportConfirmModal = new bootstrap.Modal(qs('#exportConfirmModal'));

      const inputId = qs('#task-id');
      const inputTitle = qs('#task-title');
      const inputDesc = qs('#task-desc');
      const inputStatus = qs('#task-status');
      const inputPriority = qs('#task-priority');
      const inputDeadline = qs('#task-deadline');
      const inputTags = qs('#task-tags');
      const inputSubtasks = qs('#task-subtasks');

      const toastsContainer = qs('#toasts');

      // Variables for pending actions
      let pendingDeleteId = null;
      let pendingExport = false;
      let pendingClear = false;

      // ------------------ Initializers ------------------
      qs('#year').textContent = new Date().getFullYear();

      // ------------------ Toast / Alert system ------------------
      function showToast({ type='info', title='', message='', duration=3000 }){
        const el = document.createElement('div');
        el.className = 'custom-toast show';
        const iconClass = type === 'success' ? 'toast-success' : type === 'error' ? 'toast-error' : 'toast-info';
        el.innerHTML = `
          <div class="toast-icon ${iconClass}"><i class="bi ${ type==='success' ? 'bi-check-lg' : type==='error' ? 'bi-exclamation-lg' : 'bi-info-lg' }"></i></div>
          <div style="flex:1">
            <div style="font-weight:700; font-size:13px; margin-bottom:4px">${title}</div>
            <div style="font-size:13px; color:var(--muted)">${message}</div>
          </div>
          <button class="btn-close" aria-label="Close" style="margin-left:10px"></button>
        `;
        
        toastsContainer.appendChild(el);
        const closeBtn = el.querySelector('.btn-close');
        closeBtn.onclick = () => {
          el.classList.remove('show'); setTimeout(()=>el.remove(),220);
        };
        if(duration>0){
          setTimeout(()=>{ el.classList.remove('show'); setTimeout(()=>el.remove(),220); }, duration);
        }
      }

      // ------------------ Persistence ------------------
      function save(){
        localStorage.setItem(storeKey, JSON.stringify(tasks));
        render();
      }

      // ------------------ CRUD ------------------
      function createTask(data){
        const t = {
          id: uid(),
          title: data.title || 'Sin título',
          description: data.description || '',
          status: data.status || 'todo',
          priority: data.priority || 'medium',
          tags: data.tags || [],
          deadline: data.deadline || null,
          subtasks: data.subtasks || [], // { id, text, done }
          comments: data.comments || [], // { id, text, date }
          createdAt: new Date().toISOString()
        };
        tasks.push(t);
        save();
        showToast({ type:'success', title:'Tarea creada', message: t.title });
        return t;
      }

      function updateTask(id, updates){
        const idx = tasks.findIndex(t=>t.id===id);
        if(idx===-1) return;
        tasks[idx] = { ...tasks[idx], ...updates };
        save();
        showToast({ type:'success', title:'Tarea actualizada', message: tasks[idx].title });
      }

      function deleteTask(id){
        const t = tasks.find(x=>x.id===id);
        if(!t) return;
        
        // Set pending action and show confirmation modal
        pendingDeleteId = id;
        qs('#delete-task-title').textContent = t.title;
        deleteConfirmModal.show();
      }

      // Actually perform the deletion (called after confirmation)
      function performDelete(){
        if (!pendingDeleteId) return;
        
        const t = tasks.find(x=>x.id===pendingDeleteId);
        if(!t) return;
        
        tasks = tasks.filter(x=>x.id!==pendingDeleteId);
        save();
        showToast({ type:'error', title:'Tarea eliminada', message: t.title });
        pendingDeleteId = null;
      }

      // ------------------ Render helpers ------------------
      function createPriorityBadge(prio){
        const span = document.createElement('span');
        span.className = 'priority ' + (prio==='high' ? 'prio-high' : prio==='low' ? 'prio-low' : 'prio-medium');
        span.textContent = prio === 'high' ? 'ALTA' : prio === 'low' ? 'BAJA' : 'MEDIA';
        return span;
      }

      function createTagBadge(tag){
        const s = document.createElement('span');
        s.className = 'tag-badge';
        s.textContent = tag.trim();
        return s;
      }

      function formatDateShort(dateStr){
        if(!dateStr) return '';
        const d = new Date(dateStr);
        return d.toLocaleDateString('es-CO',{ day:'2-digit', month:'short' });
      }

      // ------------------ Render task card ------------------
      function buildTaskCard(task){
        const card = document.createElement('div');
        card.className = 'task-card';
        card.draggable = true;
        card.dataset.id = task.id;

        // Title row
        const titleRow = document.createElement('div');
        titleRow.className = 'task-title';
        const titleText = document.createElement('div');
        titleText.textContent = task.title;
        const rightArea = document.createElement('div');
        rightArea.style.display='flex'; rightArea.style.gap='8px'; rightArea.style.alignItems='center';

        // Priority badge
        rightArea.appendChild(createPriorityBadge(task.priority));

        // Deadline small
        if(task.deadline){
          const dl = document.createElement('div');
          dl.className = 'small-muted';
          dl.style.fontWeight = 700;
          dl.style.fontSize = '12px';
          dl.textContent = formatDateShort(task.deadline);
          rightArea.appendChild(dl);
        }

        titleRow.appendChild(titleText);
        titleRow.appendChild(rightArea);

        // Desc
        const desc = document.createElement('div');
        desc.className = 'task-desc';
        desc.textContent = task.description || '';

        // Subtasks summary / progress
        const subtSummary = document.createElement('div');
        const totalSub = task.subtasks.length;
        const doneSub = task.subtasks.filter(s=>s.done).length;
        if(totalSub>0){
          const barWrap = document.createElement('div');
          barWrap.style.display='flex'; barWrap.style.alignItems='center'; barWrap.style.justifyContent='space-between';
          const progText = document.createElement('div');
          progText.className = 'small-muted';
          progText.textContent = `${doneSub}/${totalSub} subtareas`;
          const progress = document.createElement('div');
          progress.style.flex='1'; progress.style.margin='0 8px';
          const prog = document.createElement('div');
          prog.style.height='8px'; prog.style.borderRadius='999px'; prog.style.background='#eef2ff'; prog.style.overflow='hidden';
          const inner = document.createElement('div');
          inner.style.height='100%'; inner.style.width = (doneSub/totalSub*100)+'%'; inner.style.background='linear-gradient(90deg,var(--primary),var(--accent))';
          prog.appendChild(inner);
          progress.appendChild(prog);
          barWrap.appendChild(progText);
          barWrap.appendChild(progress);
          subtSummary.appendChild(barWrap);
        }

        // Badges and meta
        const meta = document.createElement('div');
        meta.className = 'meta-row';
        const badges = document.createElement('div'); badges.className='badges';
        (task.tags || []).slice(0,3).forEach(tag => badges.appendChild(createTagBadge(tag)));
        const metaRight = document.createElement('div');
        metaRight.className = 'small-muted';
        metaRight.textContent = new Date(task.createdAt).toLocaleDateString('es-CO');

        meta.appendChild(badges);
        meta.appendChild(metaRight);

        // Actions
        const actions = document.createElement('div');
        actions.className='task-actions';
        // Edit
        const btnEdit = document.createElement('button');
        btnEdit.className='icon-btn'; btnEdit.title='Editar';
        btnEdit.innerHTML = '<i class="bi bi-pencil"></i>';
        btnEdit.onclick = (e)=>{ e.stopPropagation(); openEdit(task.id); };
        // Details (comments/subtasks)
        const btnDetail = document.createElement('button');
        btnDetail.className='icon-btn'; btnDetail.title='Detalles';
        btnDetail.innerHTML = '<i class="bi bi-three-dots"></i>';
        btnDetail.onclick = (e)=>{ e.stopPropagation(); openDetail(task.id); };
        // Delete
        const btnDel = document.createElement('button');
        btnDel.className='icon-btn'; btnDel.title='Eliminar';
        btnDel.innerHTML = '<i class="bi bi-trash"></i>';
        btnDel.onclick = (e)=>{ e.stopPropagation(); deleteTask(task.id); };

        actions.appendChild(btnDetail);
        actions.appendChild(btnEdit);
        actions.appendChild(btnDel);

        // Compose card
        card.appendChild(titleRow);
        if(task.description) card.appendChild(desc);
        if(totalSub>0) card.appendChild(subtSummary);
        card.appendChild(meta);
        card.appendChild(actions);

        // Drag events
        card.addEventListener('dragstart', (ev)=>{
          card.classList.add('dragging');
          ev.dataTransfer.setData('text/plain', task.id);
        });
        card.addEventListener('dragend', ()=> card.classList.remove('dragging'));
        // Click open detail
        card.addEventListener('dblclick', ()=> openDetail(task.id));

        return card;
      }

      // ------------------ Render all columns ------------------
      function render(){
        // Clear lists
        [todoList, progressList, reviewList, doneList].forEach(n => n.innerHTML = '');

        const groups = { todo:[], progress:[], review:[], done:[] };
        tasks.forEach(t=> groups[t.status || 'todo'].push(t));
        
        // sort by priority + createdAt
        const prioScore = p => p==='high' ? 0 : p==='medium' ? 1 : 2;
        Object.keys(groups).forEach(k => groups[k].sort((a,b) => prioScore(a.priority) - prioScore(b.priority) || new Date(a.createdAt) - new Date(b.createdAt)));

        counts.todo.textContent = groups.todo.length;
        counts.progress.textContent = groups.progress.length;
        counts.review.textContent = groups.review.length;
        counts.done.textContent = groups.done.length;

        groups.todo.forEach(t=> todoList.appendChild(buildTaskCard(t)));
        groups.progress.forEach(t=> progressList.appendChild(buildTaskCard(t)));
        groups.review.forEach(t=> reviewList.appendChild(buildTaskCard(t)));
        groups.done.forEach(t=> doneList.appendChild(buildTaskCard(t)));

        // Insert empty states
        if(groups.todo.length===0) todoList.innerHTML = '<div class="empty-state">Sin tareas</div>';
        if(groups.progress.length===0) progressList.innerHTML = '<div class="empty-state">Sin tareas</div>';
        if(groups.review.length===0) reviewList.innerHTML = '<div class="empty-state">Sin tareas</div>';
        if(groups.done.length===0) doneList.innerHTML = '<div class="empty-state">Sin tareas</div>';
      }

      // ------------------ Events: open forms ------------------
      btnNew.addEventListener('click', ()=> openNew('todo'));
      addTodo.addEventListener('click', ()=> openNew('todo'));
      addProgress.addEventListener('click', ()=> openNew('progress'));
      addReview.addEventListener('click', ()=> openNew('review'));
      addDone.addEventListener('click', ()=> openNew('done'));

      function openNew(status){
        inputId.value = '';
        inputTitle.value = '';
        inputDesc.value = '';
        inputStatus.value = status || 'todo';
        inputPriority.value = 'medium';
        inputDeadline.value = '';
        inputTags.value = '';
        inputSubtasks.value = '';
        taskModal.show();
      }

      function openEdit(id){
        const t = tasks.find(x=>x.id===id);
        if(!t) return;
        inputId.value = t.id;
        inputTitle.value = t.title;
        inputDesc.value = t.description || '';
        inputStatus.value = t.status || 'todo';
        inputPriority.value = t.priority || 'medium';
        inputDeadline.value = t.deadline ? t.deadline.split('T')[0] : '';
        inputTags.value = (t.tags || []).join(', ');
        inputSubtasks.value = (t.subtasks || []).map(s=>s.text).join('\\n');
        taskModal.show();
      }

      // ------------------ Detail modal (comments / subtasks) ------------------
      function openDetail(id){
        const t = tasks.find(x=>x.id===id);
        if(!t) return;
        const container = qs('#detail-container');
        container.innerHTML = '';

        const header = document.createElement('div');
        header.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center">
          <div>
            <h5 style="margin:0">${t.title}</h5>
            <div class="small-muted">${t.priority.toUpperCase()} · ${t.status}</div>
          </div>
          <div style="text-align:right">
            ${(t.deadline ? `<div class="small-muted">🗓 ${formatDateShort(t.deadline)}</div>` : '')}
            <div class="small-muted">Creada: ${new Date(t.createdAt).toLocaleString('es-CO')}</div>
          </div>
        </div><hr/>`;
        container.appendChild(header);

        // description
        if(t.description){
          const d = document.createElement('div'); d.style.marginBottom='10px'; d.textContent = t.description;
          container.appendChild(d);
        }

        // subtasks editable
        const stWrap = document.createElement('div');
        stWrap.innerHTML = '<h6>Subtareas</h6>';
        const stList = document.createElement('div');
        stList.style.display='flex'; stList.style.flexDirection='column'; stList.style.gap='8px';
        (t.subtasks || []).forEach(s=>{
          const row = document.createElement('label'); row.className='subtask-item';
          const chk = document.createElement('input'); chk.type='checkbox'; chk.checked = !!s.done;
          chk.addEventListener('change', ()=> {
            s.done = chk.checked; save(); openDetail(id); // re-render
          });
          const span = document.createElement('div'); span.textContent = s.text;
          row.appendChild(chk); row.appendChild(span);
          stList.appendChild(row);
        });
        stWrap.appendChild(stList);
        container.appendChild(stWrap);

        // comments
        const cmWrap = document.createElement('div'); cmWrap.style.marginTop='14px';
        cmWrap.innerHTML = '<h6>Comentarios</h6>';
        const cmList = document.createElement('div'); cmList.style.display='flex'; cmList.style.flexDirection='column'; cmList.style.gap='10px';
        (t.comments || []).slice().reverse().forEach(c=>{
          const row = document.createElement('div'); row.style.padding='8px'; row.style.border='1px solid var(--border)'; row.style.borderRadius='8px';
          row.innerHTML = `<div style="font-weight:700">${c.author || 'Anon' } <span class="small-muted" style="font-weight:600; margin-left:8px; font-size:12px">${new Date(c.date).toLocaleString('es-CO')}</span></div>
          <div style="margin-top:6px">${c.text}</div>`;
          cmList.appendChild(row);
        });
        cmWrap.appendChild(cmList);
        
        // form add comment
        const addForm = document.createElement('div'); addForm.style.marginTop='8px';
        addForm.innerHTML = `
          <textarea id="new-comment" class="form-control" rows="2" placeholder="Escribe un comentario..."></textarea>
          <div style="display:flex;gap:8px; margin-top:8px; justify-content:flex-end">
            <input id="comment-author" class="form-control " placeholder="Tu nombre (opcional)" style="max-width:220px"/>
            <button class="btn btn-primary " id="add-comment-btn"> Comentar</button>
          </div>
        `;
        cmWrap.appendChild(addForm);
        container.appendChild(cmWrap);

        // Add comment handler
        setTimeout(()=>{
          const btn = qs('#add-comment-btn');
          btn.onclick = ()=>{
            const text = qs('#new-comment').value.trim();
            const author = qs('#comment-author').value.trim();
            if(!text) return showToast({ type:'error', title:'Comentario vacío', message:'Escribe algo antes de comentar.'});
            t.comments = t.comments || [];
            t.comments.push({ id: uid(), text, author: author || 'Anon', date: new Date().toISOString()});
            save();
            showToast({ type:'success', title:'Comentario agregado', message:''});
            openDetail(id);
          };
        }, 20);

        detailModal.show();
      }

      // ------------------ Form submit ------------------
      form.addEventListener('submit', (e)=>{
        e.preventDefault();
        // validation
        if(!inputTitle.value.trim()){
          inputTitle.classList.add('is-invalid');
          return;
        } else inputTitle.classList.remove('is-invalid');
        
        const id = inputId.value;
        const data = {
          title: inputTitle.value.trim(),
          description: inputDesc.value.trim(),
          status: inputStatus.value,
          priority: inputPriority.value,
          deadline: inputDeadline.value ? new Date(inputDeadline.value).toISOString() : null,
          tags: inputTags.value.split(',').map(s=>s.trim()).filter(Boolean),
          subtasks: inputSubtasks.value.split('\n').map(s => s.trim()).filter(Boolean).map(txt=>({ id: uid(), text: txt, done:false }))
        };

        if(id){
          updateTask(id, data);
        } else {
          createTask(data);
        }

        taskModal.hide();
      });

      // ------------------ Drag and Drop for columns ------------------
      function makeDroppable(listEl, status){
        listEl.addEventListener('dragover', (e)=>{
          e.preventDefault();
          listEl.style.background = 'linear-gradient(90deg, rgba(99,102,241,0.03), rgba(139,92,246,0.03))';
        });
        listEl.addEventListener('dragleave', ()=> listEl.style.background = 'transparent');
        listEl.addEventListener('drop', (e)=>{
          e.preventDefault();
          listEl.style.background = 'transparent';
          const id = e.dataTransfer.getData('text/plain');
          if(!id) return;
          const idx = tasks.findIndex(t=>t.id===id);
          if(idx===-1) return;
          tasks[idx].status = status;
          save();
        });
      }

      makeDroppable(todoList, 'todo');
      makeDroppable(progressList, 'progress');
      makeDroppable(reviewList, 'review');
      makeDroppable(doneList, 'done');

      // ------------------ Utility buttons ------------------
      btnClear.addEventListener('click', ()=>{
        // Show confirmation modal for clearing the board
        const taskCount = tasks.length;
        const taskText = taskCount === 1 ? '1 tarea' : `${taskCount} tareas`;
        qs('#tasks-count').textContent = taskText;
        clearConfirmModal.show();
      });

      // Actually perform the clear (called after confirmation)
      function performClear(){
        tasks = [];
        save();
        showToast({ type:'info', title:'Tablero limpiado', message:'' });
      }

      btnExport.addEventListener('click', ()=>{
        // Show confirmation modal for export
        const taskCount = tasks.length;
        const taskText = taskCount === 1 ? '1 tarea' : `${taskCount} tareas`;
        qs('#export-tasks-count').textContent = taskText;
        exportConfirmModal.show();
      });

      // Actually perform the export (called after confirmation)
      function performExport(){
        const data = JSON.stringify(tasks, null, 2);
        const blob = new Blob([data], { type:'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'kanban-export.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast({ type:'success', title:'Exportado', message:'JSON descargado' });
      }

      // ------------------ Confirmation button handlers ------------------
      qs('#confirm-delete-btn').addEventListener('click', () => {
        deleteConfirmModal.hide();
        performDelete();
      });

      qs('#confirm-clear-btn').addEventListener('click', () => {
        clearConfirmModal.hide();
        performClear();
      });

      qs('#confirm-export-btn').addEventListener('click', () => {
        exportConfirmModal.hide();
        performExport();
      });

      // ------------------ Initial seed if empty ------------------
      if(tasks.length===0){
        createTask({
          title:'Diseñar página de inicio',
          description:'Crear wireframe y componentes principales. Revisar paleta y tipografías.',
          status:'todo',
          priority:'high',
          tags:['UI','Marketing'],
          subtasks:[
            { id: uid(), text:'Wireframe', done:true },
            { id: uid(), text:'Mockup', done:false },
            { id: uid(), text:'Revisión con equipo', done:false }
          ]
        });
        createTask({
          title:'API de autenticación',
          description:'Implementar login, registro y control de sesiones.',
          status:'progress',
          priority:'medium',
          tags:['Backend','Auth'],
          subtasks:[{ id: uid(), text:'Modelo de usuario', done:true }, { id: uid(), text:'JWT', done:false }]
        });
        createTask({
          title:'Revisión final UI',
          description:'Probar en móvil y corregir responsive.',
          status:'review',
          priority:'low',
          tags:['QA'],
          subtasks:[{ id: uid(), text:'Test Android', done:false }, { id: uid(), text:'Test iOS', done:false }]
        });
      }

      // ------------------ Boot ------------------
      render();

      // Make cards keyboard-accessible: double click for details handled in buildTaskCard

      // ------------------ Save on unload (redundant) ------------------
      window.addEventListener('beforeunload', ()=> localStorage.setItem(storeKey, JSON.stringify(tasks)));
    })();