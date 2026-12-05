// Stubs of the team API and loader the settings hook talks to.
export const teamData = {
  name: 'Team',
  description: 'Bio',
  inviteCode: 'invite-code',
  picture: '/team.png',
  captainId: 1,
  leader: { name: 'Captain', picture: '', email: '' },
  members: [],
};

export const loadTeamSettings = async () => teamData;
export const deleteTeam = async () => ({ code: 200 });
export const kickTeamMember = async () => ({ code: 200 });
export const updateTeamCaptcha = async () => ({ code: 200, data: 'new-code' });
export const updateTeamInfo = async () => ({ code: 200 });
export const uploadTeamPicture = async () => ({ code: 200 });
