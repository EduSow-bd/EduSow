(function () {
  "use strict";

  const SUPABASE_URL = "https://pjytoktykbaokkuhaera.supabase.co";
  const SUPABASE_KEY = "sb_publishable_jizTuUuoywy3im2S30OzXA_PfO4mWUY";
  const AUTH_STORAGE_KEY = "edusow-study-together-auth-v1";
  let clientPromise = null;
  let learningSubjectsCache = null, learningSubjectsCacheAt = 0, learningSubjectsRequest = null;
  const learningPdfMemoryCache = new Map();
  const LEARNING_SUBJECTS_CACHE_MS = 30000;
  async function getCurrentUser(client) {
    const result = await client.auth.getSession();
    const user = result && result.data && result.data.session && result.data.session.user;
    if (result.error || !user) throw result.error || new Error("Student session unavailable.");
    return user;
  }
  function openLearningPdfCache() {
    return new Promise((resolve,reject)=>{
      if(!window.indexedDB)return reject(new Error("IndexedDB unavailable"));
      const request=indexedDB.open("edusow-learning-pdfs-v1",1);
      request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains("pdfs"))request.result.createObjectStore("pdfs");};
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error||new Error("PDF cache unavailable"));
    });
  }
  async function readCachedLearningPdf(key) {
    try{const db=await openLearningPdfCache();return await new Promise((resolve,reject)=>{
      const request=db.transaction("pdfs","readonly").objectStore("pdfs").get(key);
      request.onsuccess=()=>{db.close();resolve(request.result||null);};
      request.onerror=()=>{db.close();reject(request.error);};
    });}catch(_){return null;}
  }
  async function writeCachedLearningPdf(key,blob) {
    try{const db=await openLearningPdfCache();await new Promise((resolve,reject)=>{
      const request=db.transaction("pdfs","readwrite").objectStore("pdfs").put(blob,key);
      request.onsuccess=()=>{db.close();resolve();};
      request.onerror=()=>{db.close();reject(request.error);};
    });}catch(_){}
  }
  async function removeCachedLearningPdf(key) {
    try{const db=await openLearningPdfCache();await new Promise((resolve,reject)=>{
      const request=db.transaction("pdfs","readwrite").objectStore("pdfs").delete(key);
      request.onsuccess=()=>{db.close();resolve();};
      request.onerror=()=>{db.close();reject(request.error);};
    });}catch(_){}
  }

  function getClient() {
    if (!clientPromise) {
      clientPromise = (async function () {
        if (!window.supabase || typeof window.supabase.createClient !== "function") {
          throw new Error("EduSow's secure connection library could not load.");
        }
        const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
          auth: {
            storageKey: AUTH_STORAGE_KEY,
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: false
          }
        });
        const sessionResult = await client.auth.getSession();
        if (sessionResult.error) throw sessionResult.error;
        if (!sessionResult.data.session) {
          const signIn = await client.auth.signInAnonymously();
          if (signIn.error) throw signIn.error;
        }
        return client;
      })().catch(function (error) {
        clientPromise = null;
        throw error;
      });
    }
    return clientPromise;
  }

  function safeText(value, max, fallback) {
    const text = String(value == null ? "" : value).trim().slice(0, max);
    return text || fallback;
  }

  function hashQuestion(value) {
    const text = String(value || "").toLowerCase().replace(/\s+/g, " ").trim();
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, "0") + text.length.toString(16);
  }


  function buildLearningPath(snapshot) {
    const topics = Array.isArray(snapshot && snapshot.topics) ? snapshot.topics.slice() : [];
    const mistakes = Array.isArray(snapshot && snapshot.mistakes) ? snapshot.mistakes : [];
    const openMistakes = mistakes.filter(item => item.status !== "mastered");
    const now = Date.now();
    topics.sort(function (a, b) {
      const scoreA = Number(a.mastery_score) || 0;
      const scoreB = Number(b.mastery_score) || 0;
      const dueA = a.next_review_at ? new Date(a.next_review_at).getTime() <= now : true;
      const dueB = b.next_review_at ? new Date(b.next_review_at).getTime() <= now : true;
      if (dueA !== dueB) return dueA ? -1 : 1;
      return scoreA - scoreB;
    });
    const focus = topics.find(item => (Number(item.mastery_score) || 0) < 80) || topics[0] || null;
    if (!focus) {
      return {
        heading: "Start building your learning path",
        explanation: "Complete a quiz and EduSow will use your results to identify topics that need attention.",
        steps: [
          { title: "Choose your subject and topic", detail: "Upload a PDF, name the subject and track your progress page by page.", label: "Upload a study PDF", href: "#pdfSubjectsSection" },
          { title: "Take a short practice quiz", detail: "Your answers help EduSow understand what you already know.", label: "Create a quiz", href: "index.html#materials" },
          { title: "Return to see your recommendations", detail: "Your learning path updates when new quiz results are recorded.", label: "View progress", href: "#topicsSection" }
        ]
      };
    }
    const topic = safeText(focus.topic, 160, "your selected topic");
    const subject = safeText(focus.subject, 80, "your subject");
    const mastery = Math.max(0, Math.min(100, Number(focus.mastery_score) || 0));
    const due = !focus.next_review_at || new Date(focus.next_review_at).getTime() <= now;
    const first = mastery < 60
      ? { title: "Rebuild the key ideas", detail: "Review " + topic + " in " + subject + " before attempting another quiz.", label: "Explain this topic", href: "index.html#explainMaterialsLaunch" }
      : { title: due ? "Refresh this topic" : "Strengthen your understanding", detail: "Work through the important ideas in " + topic + " and check anything uncertain.", label: "Open study materials", href: "index.html#materials" };
    const steps = [
      first,
      { title: "Check what you understand", detail: "Take a fresh practice quiz on " + topic + " and compare your result.", label: "Create a quiz", href: "index.html#materials" },
      openMistakes.length
        ? { title: "Revisit your mistakes", detail: "You have " + openMistakes.length + " question(s) still marked for review.", label: "Review mistakes", href: "#mistakesSection" }
        : { title: "Make the ideas stick", detail: "Create flashcards for the key facts and concepts in " + topic + ".", label: "Open flashcards", href: "index.html#flashcards" }
    ];
    return {
      heading: "Your next focus: " + topic,
      explanation: subject + " · " + mastery + "% recorded mastery" + (due ? " · review is due" : " · keep building confidence"),
      steps: steps
    };
  }

  function getStudyContext() {
    let subject = "General";
    let topic = "Uncategorized";
    try {
      subject = safeText(localStorage.getItem("edusowLearningSubject"), 80, subject);
      topic = safeText(localStorage.getItem("edusowLearningTopic"), 160, topic);
    } catch (_) {}
    return { subject: subject, topic: topic };
  }

  async function recordQuizAttempt(payload) {
    const client = await getClient();
    const user = await getCurrentUser(client);
    const userId = user.id;
    const context = getStudyContext();
    const subject = safeText(payload.subject, 80, context.subject);
    const source = safeText(payload.source, 180, "EduSow Quiz Generator");
    const inferredTopic = context.topic === "Uncategorized" && source !== "EduSow Quiz Generator" ? source : context.topic;
    const topic = safeText(payload.topic, 160, inferredTopic);
    const questions = Array.isArray(payload.questions) ? payload.questions.slice(0, 30) : [];
    const score = Math.max(0, Number(payload.score) || 0);
    const maxScore = Math.max(1, Number(payload.maxScore) || questions.length || 1);
    const title = safeText(payload.title, 200, "Practice quiz");

    const activeSubject = getActiveSubjectContext();
    const pageRanges = activeSubject && Array.isArray(activeSubject.pageRanges) ? activeSubject.pageRanges : [];
    const event = {
      user_id: userId,
      event_type: "quiz_attempt",
      subject_document_id: activeSubject ? activeSubject.id : null,
      subject: activeSubject ? activeSubject.name : subject,
      topic: topic,
      title: title,
      score: score,
      max_score: maxScore,
      details: {
        percentage: Math.round((score / maxScore) * 100),
        question_count: questions.length,
        source: source,
        page_ranges: pageRanges
      }
    };

    const eventResult = await client.from("learning_events").insert(event).select("id").single();
    if (eventResult.error) throw eventResult.error;

    const mistakes = questions.filter(function (q) { return q && q.correct !== true; }).map(function (q) {
      const question = safeText(q.question, 1200, "Question");
      return {
        user_id: userId,
        question_hash: hashQuestion(question),
        subject: subject,
        topic: topic,
        question: question,
        selected_answer: safeText(q.selectedAnswer, 600, "Not answered"),
        correct_answer: safeText(q.correctAnswer, 600, "Answer unavailable"),
        explanation: safeText(q.explanation, 1600, ""),
        occurrences: 1,
        status: "needs_review",
        last_seen_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
    });

    if (mistakes.length) {
      const uniqueMistakes = Array.from(new Map(mistakes.map(item => [item.question_hash, item])).values());
      const hashes = uniqueMistakes.map(item => item.question_hash);
      const existingResult = await client.from("learning_mistakes")
        .select("question_hash,occurrences,status")
        .eq("user_id", userId)
        .in("question_hash", hashes);
      if (existingResult.error) throw existingResult.error;
      const existing = new Map((existingResult.data || []).map(item => [item.question_hash, item]));
      const mergedMistakes = uniqueMistakes.map(item => {
        const priorMistake = existing.get(item.question_hash);
        return {
          ...item,
          occurrences: (Number(priorMistake && priorMistake.occurrences) || 0) + 1,
          status: priorMistake && priorMistake.status === "mastered" ? "needs_review" : (priorMistake && priorMistake.status || item.status)
        };
      });
      const mistakeResult = await client.from("learning_mistakes").upsert(mergedMistakes, {
        onConflict: "user_id,question_hash",
        ignoreDuplicates: false
      });
      if (mistakeResult.error) throw mistakeResult.error;
    }

    const key = subject.toLowerCase().trim() + "|" + topic.toLowerCase().trim();
    const prior = await client.from("learning_topic_progress")
      .select("attempts,correct_answers")
      .eq("user_id", userId)
      .eq("subject_key", subject.toLowerCase().trim())
      .eq("topic_key", topic.toLowerCase().trim())
      .maybeSingle();
    if (prior.error) throw prior.error;

    const attempts = (Number(prior.data && prior.data.attempts) || 0) + questions.length;
    const correctAnswers = (Number(prior.data && prior.data.correct_answers) || 0) + score;
    const mastery = attempts ? Math.round((correctAnswers / attempts) * 100) : 0;
    const reviewDays = mastery < 60 ? 1 : mastery < 80 ? 2 : 5;
    const nextReview = new Date(Date.now() + reviewDays * 86400000).toISOString();

    const progressResult = await client.from("learning_topic_progress").upsert({
      user_id: userId,
      subject: subject,
      topic: topic,
      subject_key: subject.toLowerCase().trim(),
      topic_key: topic.toLowerCase().trim(),
      attempts: attempts,
      correct_answers: correctAnswers,
      mastery_score: mastery,
      last_activity_at: new Date().toISOString(),
      next_review_at: nextReview,
      updated_at: new Date().toISOString()
    }, { onConflict: "user_id,subject_key,topic_key" });
    if (progressResult.error) throw progressResult.error;

    return { eventId: eventResult.data.id, mistakesRecorded: mistakes.length, mastery: mastery };
  }

  async function recordStudySession(payload) {
    const client = await getClient();
    const user = await getCurrentUser(client);
    const context = getStudyContext();
    const durationSeconds = Math.max(0, Math.min(86400, Math.floor(Number(payload.durationSeconds) || 0)));
    if (durationSeconds < 1) return null;
    const activeSubject = getActiveSubjectContext();
    const result = await client.from("learning_events").insert({
      user_id: user.id,
      event_type: "study_session",
      subject_document_id: activeSubject ? activeSubject.id : null,
      subject: activeSubject ? activeSubject.name : safeText(payload.subject, 80, context.subject),
      topic: safeText(payload.topic, 160, context.topic),
      title: safeText(payload.title, 200, "Study session"),
      duration_seconds: durationSeconds,
      details: { source: "EduSow Pomodoro / Study Tracker", page_ranges: activeSubject ? activeSubject.pageRanges : [] }
    }).select("id").single();
    if (result.error) throw result.error;
    return result.data.id;
  }

  async function loadDashboard() {
    const client = await getClient();
    const user = await getCurrentUser(client);
    const userId = user.id;
    const results = await Promise.all([
      client.from("learning_events").select("*").eq("user_id", userId).order("occurred_at", { ascending: false }).limit(40),
      client.from("learning_mistakes").select("*").eq("user_id", userId).order("last_seen_at", { ascending: false }).limit(40),
      client.from("learning_topic_progress").select("*").eq("user_id", userId).order("mastery_score", { ascending: true }).limit(30)
    ]);
    for (const result of results) if (result.error) throw result.error;
    return {
      user: user,
      events: results[0].data || [],
      mistakes: results[1].data || [],
      topics: results[2].data || []
    };
  }

  async function updateMistakeStatus(id, status) {
    if (!["needs_review", "practicing", "mastered"].includes(status)) throw new Error("Invalid mistake status.");
    const client = await getClient();
    const user = await getCurrentUser(client);
    const result = await client.from("learning_mistakes")
      .update({ status: status, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", user.id);
    if (result.error) throw result.error;
  }

  async function deleteLearningRecords() {
    const client = await getClient();
    const user = await getCurrentUser(client);
    const userId = user.id;
    const tables = ["learning_mistakes", "learning_topic_progress", "learning_events"];
    for (const table of tables) {
      const result = await client.from(table).delete().eq("user_id", userId);
      if (result.error) throw result.error;
    }
  }

  async function askCoach(question, data, language) {
    const client = await getClient();
    const snapshot = data || await loadDashboard();
    const topics = snapshot.topics || [];
    const mistakes = snapshot.mistakes || [];
    const events = snapshot.events || [];
    const totalAttempts = topics.reduce((sum, item) => sum + (Number(item.attempts) || 0), 0);
    const totalCorrect = topics.reduce((sum, item) => sum + (Number(item.correct_answers) || 0), 0);
    const stats = {
      quizAttempts: events.filter(e => e.event_type === "quiz_attempt").length,
      questionsAttempted: totalAttempts,
      overallAccuracy: totalAttempts ? Math.round(totalCorrect / totalAttempts * 100) : null,
      openMistakes: mistakes.filter(m => m.status !== "mastered").length
    };
    const response = await client.functions.invoke("learning-coach", {
      body: {
        question: safeText(question, 1200, "Review my learning progress and recommend my next steps."),
        language: safeText(language, 40, "English"),
        stats: stats,
        weakTopics: topics.slice(0, 12),
        mistakes: mistakes.filter(m => m.status !== "mastered").slice(0, 10),
        recentActivity: events.slice(0, 10)
      }
    });
    if (response.error) {
      let message = response.error.message || "The learning coach could not respond.";
      try {
        const body = response.error.context && await response.error.context.json();
        if (body && body.error) message = body.error;
      } catch (_) {}
      throw new Error(message);
    }
    if (!response.data || !response.data.success || !response.data.answer) {
      throw new Error(response.data && response.data.error || "The learning coach returned an empty response.");
    }
    return response.data.answer;
  }


  function getActiveSubjectContext() {
    try {
      const value = JSON.parse(localStorage.getItem("edusowActiveLearningSubject") || "null");
      if (!value || !value.id) return null;
      return {
        id: String(value.id),
        name: safeText(value.name, 80, "General"),
        pageRanges: Array.isArray(value.pageRanges) ? value.pageRanges.map(Number).filter(n => Number.isInteger(n) && n > 0) : []
      };
    } catch (_) { return null; }
  }

  function setActiveSubjectContext(subject, pageRanges) {
    if (!subject || !subject.id) {
      localStorage.removeItem("edusowActiveLearningSubject");
      localStorage.removeItem("edusowLearningSubject");
      localStorage.removeItem("edusowLearningTopic");
      return;
    }
    const pages = Array.isArray(pageRanges) ? [...new Set(pageRanges.map(Number).filter(n => Number.isInteger(n) && n > 0))].sort((a,b)=>a-b) : [];
    localStorage.setItem("edusowActiveLearningSubject", JSON.stringify({ id: subject.id, name: safeText(subject.name,80,"Subject"), pageRanges: pages }));
    localStorage.setItem("edusowLearningSubject", safeText(subject.name,80,"Subject"));
    localStorage.setItem("edusowLearningTopic", pages.length ? "Pages " + pages[0] + (pages.length>1 ? "-" + pages[pages.length-1] : "") : "PDF study");
  }

  async function listLearningSubjects(forceRefresh) {
    if(!forceRefresh&&learningSubjectsCache&&Date.now()-learningSubjectsCacheAt<LEARNING_SUBJECTS_CACHE_MS)return learningSubjectsCache;
    if(!forceRefresh&&learningSubjectsRequest)return learningSubjectsRequest;
    learningSubjectsRequest=(async function(){
      const client=await getClient(),user=await getCurrentUser(client);
      const result=await client.from("learning_subjects").select("id,name,file_name,storage_path,page_count,file_size_bytes,created_at,updated_at").eq("user_id",user.id).order("created_at",{ascending:false});
      if(result.error)throw result.error;
      learningSubjectsCache=result.data||[];learningSubjectsCacheAt=Date.now();return learningSubjectsCache;
    })();
    try{return await learningSubjectsRequest;}finally{learningSubjectsRequest=null;}
  }

  async function uploadLearningSubject(file, name, pageCount) {
    if (!file || file.type !== "application/pdf" && !String(file.name||"").toLowerCase().endsWith(".pdf")) throw new Error("Choose a PDF file.");
    if (file.size > 50 * 1024 * 1024) throw new Error("This PDF is larger than the 50 MB upload limit.");
    const pages = Math.floor(Number(pageCount)||0);
    if (pages < 1 || pages > 20000) throw new Error("Could not read the PDF page count.");
    const client = await getClient();
    const user = await getCurrentUser(client);
    const id = crypto.randomUUID();
    const path = user.id + "/" + id + ".pdf";
    const sessionResult = await client.auth.getSession();
    const session = sessionResult?.data?.session;
    if (sessionResult.error || !session?.access_token) throw sessionResult.error || new Error("Student session unavailable.");
    if (!window.tus?.Upload) throw new Error("The resumable upload library did not load. Refresh the page and try again.");
    await new Promise((resolve,reject)=>{
      const uploader = new window.tus.Upload(file,{
        endpoint:"https://pjytoktykbaokkuhaera.storage.supabase.co/storage/v1/upload/resumable",
        retryDelays:[0,3000,5000,10000,20000],
        headers:{authorization:"Bearer "+session.access_token,apikey:SUPABASE_KEY},
        uploadDataDuringCreation:true,
        removeFingerprintOnSuccess:true,
        chunkSize:6*1024*1024,
        metadata:{bucketName:"learning-pdfs",objectName:path,contentType:"application/pdf",cacheControl:"3600"},
        onError:reject,
        onSuccess:resolve
      });
      uploader.start();
    });
    const result = await client.from("learning_subjects").insert({
      id:id,user_id:user.id,name:safeText(name,80,"Untitled subject"),
      file_name:safeText(file.name,255,"study-material.pdf"),storage_path:path,
      page_count:pages,file_size_bytes:file.size
    }).select("*").single();
    if (result.error) {
      await client.storage.from("learning-pdfs").remove([path]);
      throw result.error;
    }
    learningSubjectsCache=null;learningSubjectsCacheAt=0;
    return result.data;
  }

  async function renameLearningSubject(id,name) {
    const client=await getClient(); const user=await getCurrentUser(client);
    const result=await client.from("learning_subjects").update({name:safeText(name,80,"Untitled subject"),updated_at:new Date().toISOString()}).eq("id",id).eq("user_id",user.id).select("*").single();
    if(result.error) throw result.error;
    const active=getActiveSubjectContext();
    if(active&&active.id===id) setActiveSubjectContext(result.data,active.pageRanges);
    learningSubjectsCache=null;learningSubjectsCacheAt=0;
    return result.data;
  }

  async function deleteLearningSubject(id) {
    const client=await getClient(); const user=await getCurrentUser(client);
    const found=await client.from("learning_subjects").select("storage_path").eq("id",id).eq("user_id",user.id).single();
    if(found.error) throw found.error;
    const removed=await client.storage.from("learning-pdfs").remove([found.data.storage_path]);
    if(removed.error) throw removed.error;
    const result=await client.from("learning_subjects").delete().eq("id",id).eq("user_id",user.id);
    if(result.error) throw result.error;
    if(getActiveSubjectContext()?.id===id) setActiveSubjectContext(null);
    await removeCachedLearningPdf(user.id+":"+id);
    learningSubjectsCache=null;learningSubjectsCacheAt=0;learningPdfMemoryCache.delete(id);
  }

  async function getLearningSubjectStats(subject) {
    const client=await getClient(); const user=await getCurrentUser(client);
    const result=await client.from("learning_events").select("*").eq("user_id",user.id).eq("subject_document_id",subject.id).order("occurred_at",{ascending:false}).limit(1000);
    if(result.error) throw result.error;
    const events=result.data||[];
    const sets={quiz:new Set(),flashcards:new Set(),explanation:new Set(),notes:new Set()};
    const names={quiz:"quiz_attempt",flashcards:"flashcard_review",explanation:"lesson_completed",notes:"note_generated"};
    let totalSeconds=0,quizCount=0,flashcardCount=0,flashcardCardCount=0,explanationCount=0,notesCount=0,quizScore=0,quizMax=0;
    events.forEach(event=>{
      const type=Object.keys(names).find(k=>names[k]===event.event_type);
      if(type){
        (event.details?.page_ranges||[]).forEach(p=>{const n=Number(p);if(Number.isInteger(n)&&n>0&&n<=subject.page_count)sets[type].add(n);});
        if(type==="quiz"){quizCount++;quizScore+=Number(event.score)||0;quizMax+=Number(event.max_score)||0;}
        if(type==="flashcards"){flashcardCount++;flashcardCardCount+=Number(event.details?.card_count)||0;}
        if(type==="explanation")explanationCount++;
        if(type==="notes")notesCount++;
      }
      if(event.event_type==="study_session") totalSeconds+=Number(event.duration_seconds)||0;
    });
    const pct=set=>subject.page_count?Math.round(set.size/subject.page_count*100):0;
    return {events,quizPages:sets.quiz.size,flashcardPages:sets.flashcards.size,explanationPages:sets.explanation.size,notesPages:sets.notes.size,
      quizCoverage:pct(sets.quiz),flashcardCoverage:pct(sets.flashcards),explanationCoverage:pct(sets.explanation),notesCoverage:pct(sets.notes),
      totalSeconds,quizCount,flashcardCount,flashcardCardCount,explanationCount,notesCount,quizMastery:quizMax?Math.round(quizScore/quizMax*100):0};
  }


  async function getLearningSubject(id) {
    const cached=(learningSubjectsCache||[]).find(item=>item.id===id);
    if(cached)return cached;
    const client=await getClient(),user=await getCurrentUser(client);
    const result=await client.from("learning_subjects").select("*").eq("id",id).eq("user_id",user.id).single();
    if(result.error)throw result.error;return result.data;
  }
  async function downloadLearningSubjectFile(id) {
    if(learningPdfMemoryCache.has(id))return learningPdfMemoryCache.get(id);
    const pending=(async function(){
      const subject=await getLearningSubject(id),client=await getClient(),user=await getCurrentUser(client),cacheKey=user.id+":"+id;
      let blob=await readCachedLearningPdf(cacheKey);
      if(!blob){const result=await client.storage.from("learning-pdfs").download(subject.storage_path);if(result.error)throw result.error;blob=result.data;writeCachedLearningPdf(cacheKey,blob);}
      return {subject:subject,blob:blob};
    })();
    learningPdfMemoryCache.set(id,pending);
    try{const value=await pending;learningPdfMemoryCache.set(id,Promise.resolve(value));return value;}
    catch(error){learningPdfMemoryCache.delete(id);throw error;}
  }

  async function openLearningSubjectPDF(subject) {
    const client=await getClient();
    const result=await client.storage.from("learning-pdfs").createSignedUrl(subject.storage_path,300);
    if(result.error) throw result.error;
    return result.data.signedUrl;
  }

  async function recordLearningActivity(type,payload) {
    const allowed=["quiz_attempt","flashcard_review","lesson_completed","study_session","note_generated"];
    if(!allowed.includes(type)) throw new Error("Unsupported learning activity.");
    const client=await getClient(); const user=await getCurrentUser(client);
    const active=getActiveSubjectContext();
    const pages=Array.isArray(payload?.pageRanges)?payload.pageRanges:active?.pageRanges||[];
    const context=getStudyContext();
    const row={
      user_id:user.id,event_type:type,
      subject_document_id:active?.id||null,
      subject:safeText(payload?.subject,80,active?.name||context.subject),
      topic:safeText(payload?.topic,160,pages.length?"PDF pages":"Uncategorized"),
      title:safeText(payload?.title,200,type==="quiz_attempt"?"Quiz":type==="flashcard_review"?"Flashcards":type==="lesson_completed"?"Explanation":"Study session"),
      duration_seconds:Math.max(0,Math.min(86400,Math.floor(Number(payload?.durationSeconds)||0)))||null,
      score:payload?.score==null?null:Math.max(0,Number(payload.score)||0),
      max_score:payload?.maxScore==null?null:Math.max(1,Number(payload.maxScore)||1),
      details:{page_ranges:[...new Set(pages.map(Number).filter(n=>Number.isInteger(n)&&n>0))],card_count:Math.max(0,Math.floor(Number(payload?.cardCount)||0)),source:"EduSow Learning Dashboard"}
    };
    const result=await client.from("learning_events").insert(row).select("id").single();
    if(result.error) throw result.error;
    return result.data.id;
  }

  window.EduSowLearning = {
    getClient: getClient,
    recordQuizAttempt: recordQuizAttempt,
    recordStudySession: recordStudySession,
    loadDashboard: loadDashboard,
    updateMistakeStatus: updateMistakeStatus,
    deleteLearningRecords: deleteLearningRecords,
    askCoach: askCoach,
    getStudyContext: getStudyContext,
    buildLearningPath: buildLearningPath,
    listLearningSubjects: listLearningSubjects,
    uploadLearningSubject: uploadLearningSubject,
    renameLearningSubject: renameLearningSubject,
    deleteLearningSubject: deleteLearningSubject,
    getLearningSubjectStats: getLearningSubjectStats,
    openLearningSubjectPDF: openLearningSubjectPDF,
    getLearningSubject: getLearningSubject,
    downloadLearningSubjectFile: downloadLearningSubjectFile,
    setActiveSubjectContext: setActiveSubjectContext,
    getActiveSubjectContext: getActiveSubjectContext,
    recordLearningActivity: recordLearningActivity
  };
})();