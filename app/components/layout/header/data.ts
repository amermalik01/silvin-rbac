//  Profile Data
interface ProfileType {
  title: string;
  img: string;
  subtitle: string;
  url: string;
  icon: string
}


const profileDD: ProfileType[] = [
  {
    img: "/images/svgs/icon-account.svg",
    title: "My Profile",
    subtitle: "My details, attendance and leave",
    icon: "tabler:user",
    url: "/profile",
  },
  {
    img: "/images/svgs/icon-tasks.svg",
    title: "Approvals",
    subtitle: "Requests waiting for your decision",
    icon: "tabler:shield-check",
    url: "/portal/approvals",
  },
  {
    img: "/images/svgs/icon-tasks.svg",
    title: "Notifications",
    subtitle: "Everything you have been alerted about",
    icon: "tabler:bell",
    url: "/portal/notifications",
  },
];

export {
  profileDD,
};
