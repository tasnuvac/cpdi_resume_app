// Every CPDI link the app shows, in one place. When CPDI changes a URL,
// this is the only file to edit.
//
// For now every button goes to the Career Connections student sign-in
// page: students book career coaching appointments and apply to CPDI
// programs there after signing in. If CPDI later gives a direct link for
// one of these (for example, the Internship Program application), change
// just that line.

const CAREER_CONNECTIONS = "https://ccny-csm.symplicity.com/students/index.php?signin_tab=0";

export const CPDI_LINKS = {
  careerConnections: CAREER_CONNECTIONS,
  bookCoaching: CAREER_CONNECTIONS,
  internshipProgram: CAREER_CONNECTIONS,
  seniorRecruitment: CAREER_CONNECTIONS,
};