import axios from 'axios';
import type { AxiosRequestConfig } from 'axios';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

async function debugAuth() {
  const email = process.env.JIRA_EMAIL;
  const token = process.env.JIRA_TOKEN;
  const url = process.env.JIRA_URL;

  console.log('🔍 Debug Authentication');
  console.log(`Email: ${email}`);
  console.log(`Token: ${token?.substring(0, 10)}...${token?.substring(token.length - 4)}`);
  console.log(`URL: ${url}`);
  
  // Try different authentication methods. Use flags instead of embedding possibly-undefined
  // env values directly into the config so TypeScript doesn't complain about `string | undefined`.
  const authMethods = [
    {
      name: 'Basic Auth (email:token)',
      config: { useAuth: true }
    },
    {
      name: 'Authorization Header (Manual)',
      config: { useHeaderBasic: true }
    },
    {
      name: 'API v3 instead of v2',
      config: { useAuth: true },
      endpoint: '/rest/api/3/myself'
    }
  ];

  for (const method of authMethods) {
    try {
      console.log(`\n🧪 Testing: ${method.name}`);
      
      const endpoint = method.endpoint || '/rest/api/2/myself';

      // Build a type-safe AxiosRequestConfig for this attempt.
      const requestConfig: AxiosRequestConfig = {
        timeout: 10000,
        validateStatus: () => true
      };

      if (method.config) {
        if ((method.config as any).useAuth) {
          if (email && token) {
            requestConfig.auth = { username: email, password: token };
          } else {
            console.log('   ⚠️ Skipping auth: JIRA_EMAIL or JIRA_TOKEN not set');
          }
        }
        if ((method.config as any).useHeaderBasic) {
          if (email && token) {
            requestConfig.headers = {
              Authorization: `Basic ${Buffer.from(`${email}:${token}`).toString('base64')}`
            };
          } else {
            console.log('   ⚠️ Skipping header auth: JIRA_EMAIL or JIRA_TOKEN not set');
          }
        }
      }

      const response = await axios.get(`${url}${endpoint}`, requestConfig);

      console.log(`✅ Status: ${response.status}`);
      if (response.status === 200) {
        console.log(`🎉 SUCCESS! User: ${response.data.displayName}`);
        return;
      } else if (response.status === 401) {
        console.log(`❌ 401 Unauthorized`);
      } else {
        console.log(`⚠️  Unexpected status: ${response.status}`);
      }

    } catch (error: any) {
      console.log(`❌ Error: ${error.message}`);
      if (error.code === 'ENOTFOUND') {
        console.log('   💡 Check VPN connection');
      }
    }
  }
}

debugAuth().catch(console.error);