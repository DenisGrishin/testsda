require('dotenv').config();

const axios = require('axios');

const baseUrl = 'https:/git.russpass.dev/';

const projectId = '216';
// const baseUrl = 'https://gitlab.com/';
// const projectId = '72031504';
const header = {
  'PRIVATE-TOKEN': process.env.TOKEN_GIT_LAB,
};

class ApiGitLab {
  static async getMR(iid) {
    return await axios
      .get(
        `${baseUrl}/api/v4/projects/${encodeURIComponent(
          projectId
        )}/merge_requests/${iid}`,
        {
          headers: header,
        }
      )
      .then((response) => {
        return response.data;
      })
      .catch((error) => {
        console.error('Error fetching merge requests:', error);
      });
  }
}

module.exports.ApiGitLab = ApiGitLab;
