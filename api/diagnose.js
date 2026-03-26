export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { stats, wrongQuestions, subjectStats } = req.body;

  const prompt = `你是高考学习规划师，正在为江苏昆山高二学生分析学习情况并制定学习计划。

学生答题数据：
总答题：${stats.total}题，答对：${stats.correct}题，正确率：${stats.rate}%
连对记录：最高${stats.maxStreak}连对

各科情况：
${Object.entries(subjectStats||{}).map(([s,st]) => {
  const map = {physics:'物理',chemistry:'化学',geography:'地理',chinese:'语文',math:'数学',english:'英语'};
  const total = (st.c||0)+(st.w||0);
  const rate = total>0 ? Math.round((st.c||0)/total*100) : 0;
  return `${map[s]||s}：${total}题，正确率${rate}%`;
}).join('\n')}

错题知识点：${(wrongQuestions||[]).slice(-20).map(q=>q.topic||'').filter(Boolean).join('、')||'暂无'}

请输出JSON格式的分析报告（不要有任何额外内容）：
{
  "overall_level": "入门/基础/中等/良好/优秀",
  "overall_comment": "对学生整体情况的评价（2-3句，温和鼓励）",
  "weak_subjects": [
    {
      "subject": "科目英文名",
      "subject_cn": "科目中文名",
      "rate": 正确率数字,
      "level": "薄弱/一般/良好",
      "key_issues": ["主要问题1", "主要问题2"],
      "priority": 1
    }
  ],
  "weak_topics": [
    {"topic": "知识点名称", "subject": "科目", "wrong_count": 错误次数, "suggestion": "针对性建议"}
  ],
  "study_plan": {
    "this_week": ["本周任务1", "本周任务2", "本周任务3"],
    "daily_quota": {"questions": 20, "time_minutes": 30},
    "focus_subjects": ["重点科目1", "重点科目2"],
    "expected_improvement": "预计2周后正确率提升到XX%"
  },
  "encouragement": "一段激励的话（针对学生当前情况，温暖有力）",
  "next_action": "现在最应该做的一件事"
}`;

  try {
    const response = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.DEEPSEEK_API_KEY}` },
      body: JSON.stringify({ model: 'deepseek-chat', max_tokens: 2000, temperature: 0.5,
        messages: [{ role: 'user', content: prompt }] })
    });
    if (!response.ok) throw new Error(`API ${response.status}`);
    const data = await response.json();
    const text = data.choices[0].message.content.trim();
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('No JSON');
    const report = JSON.parse(match[0]);
    return res.status(200).json({ success: true, report });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}
