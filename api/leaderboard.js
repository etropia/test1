import supabase from './_supabase.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'GET') {
      const { name } = req.query;
      if (!name) return res.status(400).json({ error: 'name required' });
      const { data, error } = await supabase
        .from('cmw_leaderboard')
        .select('*')
        .eq('player_name', name)
        .order('updated_at', { ascending: false })
        .limit(1);
      if (error) throw error;
      return res.status(200).json(data[0] || null);
    }

    if (req.method === 'POST') {
      const { player_name, levels_completed, hearts_collected, fastest_time, total_time } = req.body;
      if (!player_name) return res.status(400).json({ error: 'player_name required' });

      // Check if player exists
      const { data: existing } = await supabase
        .from('cmw_leaderboard')
        .select('id, levels_completed, hearts_collected, fastest_time')
        .eq('player_name', player_name)
        .limit(1);

      if (existing && existing.length > 0) {
        const rec = existing[0];
        const newFastest = fastest_time > 0
          ? (rec.fastest_time === 0 ? fastest_time : Math.min(rec.fastest_time, fastest_time))
          : rec.fastest_time;
        const { data, error } = await supabase
          .from('cmw_leaderboard')
          .update({
            levels_completed: Math.max(rec.levels_completed, levels_completed || 0),
            hearts_collected: Math.max(rec.hearts_collected, hearts_collected || 0),
            fastest_time: newFastest,
            total_time: total_time || 0,
            updated_at: new Date().toISOString()
          })
          .eq('id', rec.id)
          .select()
          .single();
        if (error) throw error;
        return res.status(200).json(data);
      } else {
        const { data, error } = await supabase
          .from('cmw_leaderboard')
          .insert({ player_name, levels_completed: levels_completed || 0, hearts_collected: hearts_collected || 0, fastest_time: fastest_time || 0, total_time: total_time || 0 })
          .select()
          .single();
        if (error) throw error;
        return res.status(201).json(data);
      }
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('API error:', err);
    res.status(500).json({ error: err.message });
  }
}
